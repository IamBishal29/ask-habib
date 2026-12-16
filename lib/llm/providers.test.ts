import { describe, expect, it } from "vitest";

import { DEFAULT_MODELS, GROQ_JSON_MODEL, createJsonProviders, createProviders } from "./providers";

describe("createProviders", () => {
  it("orders Groq before Gemini (ADR 0004) with default models", () => {
    const providers = createProviders({ GEMINI_API_KEY: "g", GROQ_API_KEY: "q" });
    expect(providers.map((p) => [p.name, p.modelId])).toEqual([
      ["groq", DEFAULT_MODELS.groq],
      ["gemini", DEFAULT_MODELS.gemini],
    ]);
  });

  it("keeps Gemini thinking minimal so reasoning doesn't eat the answer budget", () => {
    const [gemini] = createProviders({ GEMINI_API_KEY: "g" });
    expect(gemini?.providerOptions).toEqual({
      google: { thinkingConfig: { thinkingLevel: "minimal" } },
    });
  });

  it("skips providers without a key and honours model overrides", () => {
    const providers = createProviders({ GROQ_API_KEY: "q", GROQ_MODEL: "custom-model" });
    expect(providers.map((p) => [p.name, p.modelId])).toEqual([["groq", "custom-model"]]);
  });

  it("returns no providers when no keys are set", () => {
    expect(createProviders({})).toEqual([]);
  });

  it("accepts a test server on this machine only, so our key cannot be sent elsewhere", () => {
    const withUrl = (GROQ_TEST_URL: string) =>
      createProviders({ GROQ_API_KEY: "q", GROQ_TEST_URL });
    expect(withUrl("http://127.0.0.1:3101")).toHaveLength(1);
    expect(withUrl("")).toHaveLength(1);
    for (const url of [
      "https://evil.example/v1",
      "http://localhost.evil.example",
      "http://localhost@evil.example",
      "not a url",
    ]) {
      expect(() => withUrl(url)).toThrow();
    }
  });
});

describe("createJsonProviders", () => {
  it("swaps only the Groq model and keeps its reasoning low (ADR 0006)", () => {
    const keys = { GEMINI_API_KEY: "g", GROQ_API_KEY: "q", GROQ_MODEL: "chat-only" };
    const [groq, gemini] = createJsonProviders(keys);
    expect(groq).toMatchObject({
      modelId: GROQ_JSON_MODEL,
      providerOptions: { groq: { reasoningEffort: "low" } },
    });
    expect(gemini?.modelId).toBe(DEFAULT_MODELS.gemini);
  });
});
