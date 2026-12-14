/** Test double for LlmProvider: scripted streams, no network. Import from tests only. */
import { APICallError, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

import type { LlmProvider } from "./providers";

const usage = {
  inputTokens: { total: 120, noCache: 120, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 7, text: 7, reasoning: undefined },
};

// Stream part type, derived from the mock model so it tracks the SDK version.
type DoStream = NonNullable<ConstructorParameters<typeof MockLanguageModelV4>[0]>["doStream"];
type StreamResult = Awaited<ReturnType<Extract<DoStream, (...args: never[]) => unknown>>>;
export type Chunk = StreamResult["stream"] extends ReadableStream<infer C> ? C : never;

/** A complete, successful stream that says `words`. */
export function textChunks(words: string[], extra: Chunk[] = []): Chunk[] {
  return [
    { type: "text-start", id: "t" },
    ...words.map((delta) => ({ type: "text-delta", id: "t", delta })),
    ...extra,
    { type: "text-end", id: "t" },
    {
      type: "finish",
      finishReason: { unified: "stop", raw: undefined },
      logprobs: undefined,
      usage,
    },
  ] as Chunk[];
}

/** A provider for `completeObject`: answers each call with the next text; the last one repeats. */
export function fakeObjectProvider(name: LlmProvider["name"], ...texts: string[]) {
  let call = 0;
  const model = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: texts[Math.min(call++, texts.length - 1)] ?? "" }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    }),
  });
  return { name, modelId: `${name}-model`, model } satisfies LlmProvider;
}

/** Plays one behaviour per call; the last one repeats. */
export function fakeProvider(name: LlmProvider["name"], ...behaviours: ("throw429" | Chunk[])[]) {
  let call = 0;
  const model = new MockLanguageModelV4({
    doStream: async () => {
      const behaviour = behaviours[Math.min(call++, behaviours.length - 1)] ?? [];
      if (behaviour === "throw429") {
        throw new APICallError({
          message: "quota",
          url: "https://example.test",
          requestBodyValues: {},
          statusCode: 429,
          isRetryable: true,
        });
      }
      return { stream: simulateReadableStream<Chunk>({ chunks: behaviour }) };
    },
  });
  return { name, modelId: `${name}-model`, model } satisfies LlmProvider;
}
