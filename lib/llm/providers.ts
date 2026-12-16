import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel, streamText } from "ai";

/** Vendor-specific call settings, typed from streamText itself (not exported by `ai` v7). */
export type ProviderOptions = NonNullable<Parameters<typeof streamText>[0]["providerOptions"]>;

/** Call policy from docs/decisions/0003-free-llm-providers.md. */
export const LLM_POLICY = {
  temperature: 0.2,
  /** Abort an attempt if the first token takes longer than this. */
  firstTokenTimeoutMs: 15_000,
  /** Retries on the same provider for 5xx or network errors. */
  retriesOn5xx: 1,
} as const;

export const DEFAULT_MODELS = {
  gemini: "gemini-3.5-flash",
  groq: "qwen/qwen3.8-27b",
} as const;

/**
 * Groq model for structured output (ADR 0006). The chat model often breaks the JSON schema;
 * this one is held to it by Groq. Its free limits are separate from the chat model's.
 */
export const GROQ_JSON_MODEL = "openai/gpt-oss-20b";

export type ProviderName = keyof typeof DEFAULT_MODELS;

/** Adapter: the rest of the app only sees this shape, never a vendor SDK. */
export interface LlmProvider {
  name: ProviderName;
  modelId: string;
  model: LanguageModel;
  /** Vendor-specific settings sent with every call. */
  providerOptions?: ProviderOptions;
}

/**
 * Gemini 3.x thinks before answering by default. Measured: reasoning used 286 of 300 output
 * tokens (answers cut off) and added seconds to the first token. Grounded CV answers don't
 * need it, so thinking is kept minimal.
 */
const GEMINI_OPTIONS: ProviderOptions = {
  google: { thinkingConfig: { thinkingLevel: "minimal" } },
};

/** gpt-oss always reasons before it answers; "low" keeps that from using up the output budget. */
const GROQ_JSON_OPTIONS: ProviderOptions = { groq: { reasoningEffort: "low" } };

type Env = Record<string, string | undefined>;

/**
 * Lets the end-to-end tests put a fake Groq server in place of the real one. Only this machine is
 * accepted: anywhere else, the setting would send our API key and the questions to a stranger.
 */
function groqTestUrl(env: Env): string | undefined {
  const url = env.GROQ_TEST_URL;
  if (!url) return undefined;
  const { protocol, hostname } = new URL(url);
  if (protocol !== "http:" || !["localhost", "127.0.0.1"].includes(hostname)) {
    throw new Error("GROQ_TEST_URL must be an http URL on localhost.");
  }
  return url;
}

/**
 * Providers in fallback order: Groq first, then Gemini (ADR 0004). A provider without an API key is
 * skipped. Server-only: keys come from environment variables, never from the client.
 */
export function createProviders(env: Env = process.env): LlmProvider[] {
  const providers: LlmProvider[] = [];
  if (env.GROQ_API_KEY) {
    const modelId = env.GROQ_MODEL || DEFAULT_MODELS.groq;
    const groq = createGroq({ apiKey: env.GROQ_API_KEY, baseURL: groqTestUrl(env) });
    providers.push({ name: "groq", modelId, model: groq(modelId) });
  }
  if (env.GEMINI_API_KEY) {
    const modelId = env.GEMINI_MODEL || DEFAULT_MODELS.gemini;
    const google = createGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY });
    providers.push({
      name: "gemini",
      modelId,
      model: google(modelId),
      providerOptions: GEMINI_OPTIONS,
    });
  }
  return providers;
}

/** The same order for structured output, with the Groq model that keeps to a JSON schema. */
export function createJsonProviders(env: Env = process.env): LlmProvider[] {
  const modelId = env.GROQ_JSON_MODEL || GROQ_JSON_MODEL;
  return createProviders({ ...env, GROQ_MODEL: modelId }).map((provider) =>
    provider.name === "groq" ? { ...provider, providerOptions: GROQ_JSON_OPTIONS } : provider,
  );
}
