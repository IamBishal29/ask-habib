import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessageStreamWriter,
} from "ai";

import { failureResponse, parseBody, rateLimitedResponse } from "@/lib/api/http";
import { createCitationFilter } from "@/lib/guardrails/citations";
import { consoleGuardLogger, flagInjection, type GuardLogger } from "@/lib/guardrails/log";
import { createNumberCheck, type NumberCheck } from "@/lib/guardrails/numbers";
import { detectRefusal } from "@/lib/guardrails/refusal";
import { findOutOfScopeTopic, outOfScopeAnswer } from "@/lib/guardrails/scope";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import {
  createProviders,
  streamCompletion,
  type CompletionStream,
  type LlmLogger,
  type LlmProvider,
} from "@/lib/llm";
import {
  buildChatSystemPrompt,
  fillSlots,
  loadPrompt,
  type Prompt,
  type SystemPrompt,
} from "@/lib/prompts";
import { recordQuestion, type AskedQuestion, type QuestionRecorder } from "@/lib/questions";
import { lazyUpstashLimiter, type RateLimiter } from "@/lib/ratelimit";
import { cvUrl } from "@/lib/site";

import { publicContact } from "./contact";
import type { ChatUIMessage, Citation, Refusal } from "./events";
import { chatRequestSchema, toModelMessages, trimHistory } from "./request";

const MAX_OUTPUT_TOKENS = 600; // ADR 0002
/** Short, because the visitor is already reading the first answer. */
const RETRY_POLICY = { timeoutMs: 8_000, retriesOn5xx: 0 };
const INTERRUPTED = "The answer was interrupted. Please try again.";
const CAVEAT = "Some figures in this answer could not be verified. Please confirm them with Habib.";

export interface ChatGrounding {
  kb: KnowledgeBase;
  prompt: SystemPrompt;
  retryPrompt: Prompt;
  checkNumbers: NumberCheck;
}

/** Everything the handler needs from outside, so tests can pass fakes. */
export interface ChatDeps {
  providers: () => LlmProvider[];
  grounding: () => Promise<ChatGrounding>;
  limiter: RateLimiter;
  record: QuestionRecorder;
  log?: LlmLogger;
  guardLog?: GuardLogger;
}

/** POST /api/chat: validate, call the model, stream the checked answer. */
export function createChatHandler(deps: ChatDeps) {
  const guardLog = deps.guardLog ?? consoleGuardLogger;
  return async function POST(request: Request): Promise<Response> {
    const body = await parseBody(request, chatRequestSchema);
    if (!body.ok) return body.response;
    // After validation, so that a malformed request does not cost the visitor a question.
    const limit = await deps.limiter(request);
    if (!limit.allowed) return rateLimitedResponse(limit);

    const question = body.data.messages.at(-1)?.content ?? "";
    try {
      const grounding = await deps.grounding();
      const { prompt, retryPrompt } = grounding;

      flagInjection("chat", question, guardLog);
      const topic = findOutOfScopeTopic(question);
      if (topic) {
        guardLog({ event: "scope_declined", topic });
        deps.record({ question, outcome: "out_of_scope", topic });
        return declineWithoutModel(outOfScopeAnswer(topic), grounding.kb);
      }

      const providers = deps.providers();
      const messages = toModelMessages(trimHistory(body.data.messages));
      const options = { signal: request.signal, log: deps.log };

      const first = await streamCompletion(
        providers,
        { ...prompt, messages, maxOutputTokens: MAX_OUTPUT_TOKENS },
        options,
      );
      const regenerate = (answer: string, unverified: string[]) =>
        streamCompletion(
          providers,
          {
            system: prompt.system,
            promptVersion: `${prompt.promptVersion}+${retryPrompt.ref}`,
            messages: [
              ...messages,
              { role: "assistant", content: answer },
              { role: "user", content: fillSlots(retryPrompt, { numbers: unverified.join(", ") }) },
            ],
            maxOutputTokens: MAX_OUTPUT_TOKENS,
          },
          { ...options, ...RETRY_POLICY },
        );
      return streamAnswer(first, grounding, regenerate, (outcome, provider) => {
        if (!request.signal.aborted) deps.record({ question, outcome, provider });
      });
    } catch (error) {
      if (!request.signal.aborted) deps.record({ question, outcome: "failed" });
      return failureResponse(error, request, "chat");
    }
  };
}

/**
 * Streams the answer, then checks its numbers. Unverified numbers trigger one new answer;
 * if that fails too, or cannot start, the result carries a caveat.
 */
function streamAnswer(
  first: CompletionStream,
  { kb, checkNumbers }: ChatGrounding,
  regenerate: (answer: string, unverified: string[]) => Promise<CompletionStream>,
  onOutcome: (outcome: AskedQuestion["outcome"], provider: CompletionStream["provider"]) => void,
): Response {
  const stream = createUIMessageStream<ChatUIMessage>({
    // Runs for failures after the first token; the status is already 200 by then.
    onError: () => {
      onOutcome("failed", first.provider);
      return INTERRUPTED;
    },
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      let provider = first.provider;
      let answer = await writeAnswer(writer, "answer-1", first, kb);
      let unverified = checkNumbers(answer.text);

      if (unverified.length > 0) {
        // A retry that cannot start must not cost the visitor the answer they already have.
        const retry = await regenerate(answer.text, unverified).catch(() => undefined);
        if (retry) {
          writer.write({ type: "data-revision", data: { reason: "unverified_numbers" } });
          provider = retry.provider;
          answer = await writeAnswer(writer, "answer-2", retry, kb);
          unverified = checkNumbers(answer.text);
        }
      }

      const refusal = describeRefusal(answer.text, kb);
      writer.write({
        type: "data-result",
        data: {
          citations: answer.citations,
          checks: { invalidCitations: answer.invalidCitations, unverifiedNumbers: unverified },
          ...(unverified.length > 0 && { caveat: CAVEAT }),
          ...(refusal && { refusal }),
        },
      });
      writer.write({ type: "finish" });
      onOutcome(refusal?.reason ?? (unverified.length > 0 ? "unverified" : "answered"), provider);
    },
  });
  return createUIMessageStreamResponse({ stream });
}

/** Sends a fixed answer in the same format as a streamed one, so the UI needs no special case. */
function declineWithoutModel(text: string, kb: KnowledgeBase): Response {
  const stream = createUIMessageStream<ChatUIMessage>({
    execute: ({ writer }) => {
      const id = "answer-1";
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: text });
      writer.write({ type: "text-end", id });
      const refusal = describeRefusal(text, kb);
      const checks = { invalidCitations: 0, unverifiedNumbers: [] };
      writer.write({
        type: "data-result",
        data: { citations: [], checks, ...(refusal && { refusal }) },
      });
      writer.write({ type: "finish" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

function describeRefusal(answer: string, kb: KnowledgeBase): Refusal | undefined {
  const reason = detectRefusal(answer);
  if (!reason) return undefined;
  return { reason, contact: publicContact(kb), cvUrl };
}

/** Streams one text part through the citation filter and returns what was sent. */
async function writeAnswer(
  writer: UIMessageStreamWriter<ChatUIMessage>,
  id: string,
  completion: CompletionStream,
  kb: KnowledgeBase,
) {
  const filter = createCitationFilter((section) => kb.sections.has(section));
  let text = "";
  const send = (delta: string) => {
    if (!delta) return;
    text += delta;
    writer.write({ type: "text-delta", id, delta });
  };

  writer.write({ type: "text-start", id });
  for await (const chunk of completion.textStream) send(filter.push(chunk));
  send(filter.end());
  writer.write({ type: "text-end", id });
  if (!text.trim()) throw new Error("Empty answer");

  const citations = filter.cited.flatMap((section): Citation[] => {
    const found = kb.sections.get(section);
    return found ? [{ id: found.id, kind: found.kind, title: found.title }] : [];
  });
  return { text, citations, invalidCitations: filter.invalidCount };
}

/** Everything derived from the knowledge base and the prompt files. */
export async function buildGrounding(kb: KnowledgeBase): Promise<ChatGrounding> {
  return {
    kb,
    prompt: await buildChatSystemPrompt(kb),
    retryPrompt: await loadPrompt("number-retry"),
    checkNumbers: createNumberCheck(kb),
  };
}

let cached: Promise<ChatGrounding> | undefined;

/** Loads the knowledge base and prompt once per server instance; a failed load is retried. */
export function loadGrounding(): Promise<ChatGrounding> {
  cached ??= loadKnowledgeBase()
    .then(buildGrounding)
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}

export const defaultChatDeps: ChatDeps = {
  providers: () => createProviders(),
  grounding: loadGrounding,
  limiter: lazyUpstashLimiter("chat"),
  record: recordQuestion,
};
