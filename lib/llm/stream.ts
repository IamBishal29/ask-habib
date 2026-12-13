import { streamText, type ModelMessage } from "ai";

import { consoleLogger, type LlmLogger } from "./log";
import { withFallback, type PolicyOptions } from "./policy";
import { LLM_POLICY, type LlmProvider } from "./providers";

export interface CompletionRequest {
  system: string;
  /** Prompt reference such as "chat-system@1"; required so no call goes unattributed. */
  promptVersion: string;
  messages: ModelMessage[];
  maxOutputTokens: number;
}

export interface CompletionStream {
  provider: LlmProvider["name"];
  modelId: string;
  /** Answer text. Throws if the provider fails after the first token (no fallback then). */
  textStream: AsyncIterable<string>;
}

/**
 * Streams a completion with the ADR 0003 policy. An attempt counts as successful once the
 * first text chunk arrives; errors or timeouts before that trigger retry or fallback.
 * After the first chunk the answer is committed to that provider.
 */
export async function streamCompletion(
  providers: LlmProvider[],
  request: CompletionRequest,
  options: PolicyOptions = {},
): Promise<CompletionStream> {
  const baseLog = options.log ?? consoleLogger;
  const log: LlmLogger = (event) => baseLog({ ...event, promptVersion: request.promptVersion });
  const started = Date.now();

  const { value, provider } = await withFallback(
    providers,
    async (p, signal) => {
      const result = streamText({
        model: p.model,
        system: request.system,
        messages: request.messages,
        temperature: LLM_POLICY.temperature,
        maxOutputTokens: request.maxOutputTokens,
        providerOptions: p.providerOptions,
        maxRetries: 0, // our policy owns retries and fallback
        onError: () => {}, // the default logs the request body (user messages); we handle errors
        abortSignal: signal,
      });
      const parts = result.stream[Symbol.asyncIterator]();
      const first = await firstText(parts);
      return { result, parts, first };
    },
    { ...options, log },
  );

  async function* textStream(): AsyncGenerator<string> {
    if (value.first !== undefined) yield value.first;
    for (let next = await value.parts.next(); !next.done; next = await value.parts.next()) {
      const part = next.value;
      if (part.type === "text-delta") yield part.text;
      else if (part.type === "error") throw part.error;
      else if (part.type === "abort") throw new Error("Stream aborted");
    }
    const usage = await value.result.usage;
    log({
      event: "llm_usage",
      provider: provider.name,
      model: provider.modelId,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalMs: Date.now() - started,
    });
  }

  return { provider: provider.name, modelId: provider.modelId, textStream: textStream() };
}

type Parts = AsyncIterator<{ type: string } & Record<string, unknown>>;

/** Reads parts until the first text; throws on an error part. `undefined` = empty answer. */
async function firstText(parts: Parts): Promise<string | undefined> {
  for (let next = await parts.next(); !next.done; next = await parts.next()) {
    const part = next.value;
    if (part.type === "text-delta" && typeof part.text === "string" && part.text) return part.text;
    if (part.type === "error") throw part.error;
    if (part.type === "abort") throw new Error("Stream aborted");
  }
  return undefined;
}
