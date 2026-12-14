import type { ProviderName } from "./providers";

export type AttemptOutcome =
  "ok" | "rate_limited" | "server_error" | "timeout" | "invalid_output" | "error";

/**
 * Everything we log about LLM calls. The type has no field for prompt text, answers or IPs,
 * so personal data cannot be logged by accident. `promptVersion` (e.g. "chat-system@1")
 * ties a change in behaviour to the prompt that caused it.
 */
export type LlmLogEvent =
  | {
      event: "llm_attempt";
      promptVersion?: string;
      provider: ProviderName;
      model: string;
      attempt: number;
      outcome: AttemptOutcome;
      /** Time to first token (stream) or to the full result. */
      latencyMs: number;
      statusCode?: number;
    }
  | {
      event: "llm_usage";
      promptVersion?: string;
      provider: ProviderName;
      model: string;
      inputTokens?: number;
      outputTokens?: number;
      totalMs: number;
    };

export type LlmLogger = (event: LlmLogEvent) => void;

/** Default logger: one JSON line per event (Vercel captures stdout). */
export const consoleLogger: LlmLogger = (event) => console.info(JSON.stringify(event));
