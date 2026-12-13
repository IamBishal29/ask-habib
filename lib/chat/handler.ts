import { createUIMessageStream, createUIMessageStreamResponse } from "ai";

import { createCitationFilter } from "@/lib/guardrails/citations";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import {
  AllProvidersFailedError,
  createProviders,
  streamCompletion,
  type CompletionStream,
  type LlmLogger,
  type LlmProvider,
} from "@/lib/llm";
import { buildChatSystemPrompt, type SystemPrompt } from "@/lib/prompts";

import type { ChatError, ChatErrorCode, ChatUIMessage, Citation } from "./events";
import { chatRequestSchema, trimHistory, type ChatMessage } from "./request";

const MAX_OUTPUT_TOKENS = 600; // ADR 0002
const TEXT_ID = "answer";
const INTERRUPTED = "The answer was interrupted. Please try again.";

export interface ChatGrounding {
  kb: KnowledgeBase;
  prompt: SystemPrompt;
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
      const { kb, prompt } = await deps.grounding();
      const completion = await streamCompletion(
        deps.providers(),
        { ...prompt, messages: trimHistory(body.messages), maxOutputTokens: MAX_OUTPUT_TOKENS },
        { signal: request.signal, log: deps.log },
      );
      return streamAnswer(completion, kb);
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

/** Sends text as it arrives, then one `data-result` event with the verified citations. */
function streamAnswer(completion: CompletionStream, kb: KnowledgeBase): Response {
  const stream = createUIMessageStream<ChatUIMessage>({
    // Runs for failures after the first token; the status is already 200 by then.
    onError: () => INTERRUPTED,
    execute: async ({ writer }) => {
      const filter = createCitationFilter((id) => kb.sections.has(id));
      let empty = true;
      const send = (delta: string) => {
        if (!delta) return;
        if (delta.trim()) empty = false;
        writer.write({ type: "text-delta", id: TEXT_ID, delta });
      };

      writer.write({ type: "start" });
      writer.write({ type: "text-start", id: TEXT_ID });
      for await (const chunk of completion.textStream) send(filter.push(chunk));
      send(filter.end());
      writer.write({ type: "text-end", id: TEXT_ID });
      if (empty) throw new Error("Empty answer");

      const citations = filter.cited.flatMap((id): Citation[] => {
        const section = kb.sections.get(id);
        return section ? [{ id, kind: section.kind, title: section.title }] : [];
      });
      writer.write({
        type: "data-result",
        data: { citations, checks: { invalidCitations: filter.invalidCount } },
      });
      writer.write({ type: "finish" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

let cached: Promise<ChatGrounding> | undefined;

/** Loads the knowledge base and prompt once per server instance; a failed load is retried. */
export function loadGrounding(): Promise<ChatGrounding> {
  cached ??= (async () => {
    const kb = await loadKnowledgeBase();
    return { kb, prompt: await buildChatSystemPrompt(kb) };
  })().catch((error: unknown) => {
    cached = undefined;
    throw error;
  });
  return cached;
}

export const defaultChatDeps: ChatDeps = {
  providers: () => createProviders(),
  grounding: loadGrounding,
};
