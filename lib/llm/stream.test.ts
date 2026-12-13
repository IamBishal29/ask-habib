import { APICallError, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";

import type { LlmLogEvent } from "./log";
import type { LlmProvider } from "./providers";
import { streamCompletion } from "./stream";

const usage = {
  inputTokens: { total: 120, noCache: 120, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 7, text: 7, reasoning: undefined },
};

// Stream part type, derived from the mock model so it tracks the SDK version.
type DoStream = NonNullable<ConstructorParameters<typeof MockLanguageModelV4>[0]>["doStream"];
type StreamResult = Awaited<ReturnType<Extract<DoStream, (...args: never[]) => unknown>>>;
type Chunk = StreamResult["stream"] extends ReadableStream<infer C> ? C : never;

function textChunks(words: string[], extra: Chunk[] = []): Chunk[] {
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

function fake(name: LlmProvider["name"], behaviour: "throw429" | Chunk[]): LlmProvider {
  const model = new MockLanguageModelV4({
    doStream: async () => {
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
  return { name, modelId: `${name}-model`, model };
}

const request = {
  system: "Answer from the knowledge base.",
  promptVersion: "chat-system@1",
  messages: [{ role: "user" as const, content: "SECRET-QUESTION-TEXT about Habib" }],
  maxOutputTokens: 600,
};

async function collect(stream: AsyncIterable<string>) {
  let text = "";
  for await (const chunk of stream) text += chunk;
  return text;
}

describe("streamCompletion", () => {
  it("streams the primary provider's answer and logs usage without content", async () => {
    const events: LlmLogEvent[] = [];
    const result = await streamCompletion(
      [fake("gemini", textChunks(["Habib ", "knows ", "C#."])), fake("groq", textChunks(["no"]))],
      request,
      { log: (e) => events.push(e) },
    );

    expect(result.provider).toBe("gemini");
    expect(await collect(result.textStream)).toBe("Habib knows C#.");
    expect(events.map((e) => e.event)).toEqual(["llm_attempt", "llm_usage"]);
    expect(events[1]).toMatchObject({ provider: "gemini", inputTokens: 120, outputTokens: 7 });
    expect(events.every((e) => e.promptVersion === "chat-system@1")).toBe(true);
    expect(JSON.stringify(events)).not.toMatch(/SECRET-QUESTION-TEXT|Habib knows/);
  });

  it("falls back to Groq when Gemini returns 429, without dumping the request to the console", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const events: LlmLogEvent[] = [];
    const result = await streamCompletion(
      [fake("gemini", "throw429"), fake("groq", textChunks(["From ", "Groq."]))],
      request,
      { log: (e) => events.push(e) },
    );

    expect(result.provider).toBe("groq");
    expect(await collect(result.textStream)).toBe("From Groq.");
    expect(events[0]).toMatchObject({ provider: "gemini", outcome: "rate_limited" });
    expect(consoleError).not.toHaveBeenCalled(); // the SDK default would log request bodies
    consoleError.mockRestore();
  });

  it("falls back when the stream errors before the first token", async () => {
    const failing: Chunk[] = [
      {
        type: "error",
        error: Object.assign(new Error("overloaded"), { statusCode: 503 }),
      } as Chunk,
    ];
    const result = await streamCompletion(
      [fake("gemini", failing), fake("groq", textChunks(["OK"]))],
      request,
      { log: () => {}, retriesOn5xx: 0 },
    );
    expect(result.provider).toBe("groq");
    expect(await collect(result.textStream)).toBe("OK");
  });

  it("does not fall back after the first token: the stream throws instead", async () => {
    const midError = textChunks(
      ["Half "],
      [{ type: "error", error: new Error("dropped") } as Chunk],
    );
    const result = await streamCompletion(
      [fake("gemini", midError), fake("groq", textChunks(["never used"]))],
      request,
      { log: () => {} },
    );
    expect(result.provider).toBe("gemini");
    await expect(collect(result.textStream)).rejects.toThrow("dropped");
  });
});
