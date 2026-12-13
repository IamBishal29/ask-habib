import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessageStreamWriter,
} from "ai";

import { createCitationFilter } from "@/lib/guardrails/citations";
import { createNumberCheck, type NumberCheck } from "@/lib/guardrails/numbers";
import { detectRefusal } from "@/lib/guardrails/refusal";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import {
  AllProvidersFailedError,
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
import { cvUrl } from "@/lib/site";

import type { ChatError, ChatErrorCode, ChatUIMessage, Citation, Refusal } from "./events";
import { chatRequestSchema, trimHistory, type ChatMessage } from "./request";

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
  log?: LlmLogger;
}

/** POST /api/chat: validate, call the model, stream the checked answer. */
export function createChatHandler(deps: ChatDeps) {
  return async function POST(request: Request): Promise<Response> {
    const body = await parseBody(request);
    if (!body.ok) {
      return errorResponse(400, "invalid_request", "The request is not valid.", body.issues);
    }

    try {
      const grounding = await deps.grounding();
      const { prompt, retryPrompt } = grounding;
      const providers = deps.providers();
      const messages = trimHistory(body.messages);
      const options = { signal: request.signal, log: deps.log };

      const first = await streamCompletion(
        providers,
        { ...prompt, messages, maxOutputTokens: MAX_OUTPUT_TOKENS },
        options,
      );
      return streamAnswer(first, grounding, (answer, unverified) =>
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
        ),
      );
    } catch (error) {
      if (request.signal.aborted) return new Response(null, { status: 499 }); // client left
      if (error instanceof AllProvidersFailedError) {
        return errorResponse(503, "ai_busy", "The AI is busy. Please try again in a minute.");
      }
      // Name only: messages of unexpected errors could contain user text.
      console.error(`chat_error ${error instanceof Error ? error.name : "unknown"}`);
      return errorResponse(500, "internal_error", "Something went wrong.");
    }
  };
}

type ParsedBody = { ok: true; messages: ChatMessage[] } | { ok: false; issues: string[] };

async function parseBody(request: Request): Promise<ParsedBody> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, issues: ["body: must be valid JSON"] };
  }
  const result = chatRequestSchema.safeParse(json);
  if (result.success) return { ok: true, messages: result.data.messages };
  const issues = result.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`);
  return { ok: false, issues };
}

function errorResponse(status: number, code: ChatErrorCode, message: string, issues?: string[]) {
  const body: ChatError = { error: { code, message, ...(issues && { issues }) } };
  return Response.json(body, { status });
}

/**
 * Streams the answer, then checks its numbers. Unverified numbers trigger one new answer;
 * if that fails too, or cannot start, the result carries a caveat.
 */
function streamAnswer(
  first: CompletionStream,
  { kb, checkNumbers }: ChatGrounding,
  regenerate: (answer: string, unverified: string[]) => Promise<CompletionStream>,
): Response {
  const stream = createUIMessageStream<ChatUIMessage>({
    // Runs for failures after the first token; the status is already 200 by then.
    onError: () => INTERRUPTED,
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      let answer = await writeAnswer(writer, "answer-1", first, kb);
      let unverified = checkNumbers(answer.text);

      if (unverified.length > 0) {
        // A retry that cannot start must not cost the visitor the answer they already have.
        const retry = await regenerate(answer.text, unverified).catch(() => undefined);
        if (retry) {
          writer.write({ type: "data-revision", data: { reason: "unverified_numbers" } });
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
    },
  });
  return createUIMessageStreamResponse({ stream });
}

function describeRefusal(answer: string, kb: KnowledgeBase): Refusal | undefined {
  const reason = detectRefusal(answer);
  if (!reason) return undefined;
  // Listed one by one, so a new knowledge-base field is never published by accident.
  const { email, phone, linkedin, github, website } = kb.contact;
  return { reason, contact: { email, phone, linkedin, github, website }, cvUrl };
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
};
