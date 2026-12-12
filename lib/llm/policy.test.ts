import type { LanguageModel } from "ai";
import { describe, expect, it } from "vitest";

import type { LlmLogEvent } from "./log";
import { AllProvidersFailedError, withFallback } from "./policy";
import type { LlmProvider } from "./providers";

const gemini: LlmProvider = { name: "gemini", modelId: "g", model: {} as LanguageModel };
const groq: LlmProvider = { name: "groq", modelId: "q", model: {} as LanguageModel };

const httpError = (statusCode: number) =>
  Object.assign(new Error(`HTTP ${statusCode}`), { statusCode });

/** Runs withFallback with scripted results per call: a value, or an error to throw. */
async function run(script: (Error | "ok" | "hang")[], options: { timeoutMs?: number } = {}) {
  const calls: string[] = [];
  const events: LlmLogEvent[] = [];
  let i = 0;
  const result = withFallback(
    [gemini, groq],
    async (provider) => {
      calls.push(provider.name);
      const step = script[i++];
      if (step === "hang") return new Promise<string>(() => {});
      if (step instanceof Error) throw step;
      return `answer from ${provider.name}`;
    },
    { log: (e) => events.push(e), timeoutMs: options.timeoutMs ?? 1000 },
  );
  return { result, calls, events };
}

describe("withFallback", () => {
  it("returns the first provider's answer", async () => {
    const { result, calls, events } = await run(["ok"]);
    await expect(result).resolves.toMatchObject({ value: "answer from gemini" });
    expect(calls).toEqual(["gemini"]);
    expect(events).toEqual([
      expect.objectContaining({ provider: "gemini", outcome: "ok", attempt: 1 }),
    ]);
  });

  it("retries a 5xx once on the same provider", async () => {
    const { result, calls } = await run([httpError(503), "ok"]);
    await expect(result).resolves.toMatchObject({ value: "answer from gemini" });
    expect(calls).toEqual(["gemini", "gemini"]);
  });

  it("falls back after the retry also fails", async () => {
    const { result, calls } = await run([httpError(500), httpError(502), "ok"]);
    await expect(result).resolves.toMatchObject({ value: "answer from groq" });
    expect(calls).toEqual(["gemini", "gemini", "groq"]);
  });

  it("falls back on 429 without retrying", async () => {
    const { result, calls, events } = await run([httpError(429), "ok"]);
    await expect(result).resolves.toMatchObject({ value: "answer from groq" });
    expect(calls).toEqual(["gemini", "groq"]);
    expect(events[0]).toMatchObject({ outcome: "rate_limited", statusCode: 429 });
  });

  it("falls back when a provider hangs past the timeout", async () => {
    const { result, calls, events } = await run(["hang", "ok"], { timeoutMs: 20 });
    await expect(result).resolves.toMatchObject({ value: "answer from groq" });
    expect(calls).toEqual(["gemini", "groq"]);
    expect(events[0]).toMatchObject({ outcome: "timeout" });
  });

  it("retries network errors like a 5xx", async () => {
    const { result, calls } = await run([new TypeError("fetch failed"), "ok"]);
    await expect(result).resolves.toMatchObject({ value: "answer from gemini" });
    expect(calls).toEqual(["gemini", "gemini"]);
  });

  it("throws AllProvidersFailedError with every attempt when all fail", async () => {
    const { result } = await run([httpError(429), httpError(401)]);
    const error = await result.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AllProvidersFailedError);
    expect((error as AllProvidersFailedError).attempts).toEqual([
      { provider: "gemini", outcome: "rate_limited", statusCode: 429 },
      { provider: "groq", outcome: "error", statusCode: 401 },
    ]);
  });

  it("fails clearly when no provider is configured", async () => {
    await expect(withFallback([], async () => "x")).rejects.toThrow("none configured");
  });

  it("stops without fallback when the caller aborts", async () => {
    const controller = new AbortController();
    const calls: string[] = [];
    const result = withFallback(
      [gemini, groq],
      async (provider) => {
        calls.push(provider.name);
        controller.abort(new Error("client left"));
        throw new Error("aborted");
      },
      { signal: controller.signal, log: () => {} },
    );
    await expect(result).rejects.toThrow("aborted");
    expect(calls).toEqual(["gemini"]);
  });
});
