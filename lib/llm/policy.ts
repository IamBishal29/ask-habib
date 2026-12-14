import { NoObjectGeneratedError } from "ai";

import { consoleLogger, type AttemptOutcome, type LlmLogger } from "./log";
import { LLM_POLICY, type LlmProvider, type ProviderName } from "./providers";

export interface AttemptRecord {
  provider: ProviderName;
  outcome: AttemptOutcome;
  statusCode?: number;
}

/** Every provider failed. The route turns this into the "AI is busy" message (#20). */
export class AllProvidersFailedError extends Error {
  constructor(readonly attempts: AttemptRecord[]) {
    super(
      `All LLM providers failed: ${attempts.map((a) => `${a.provider}:${a.outcome}`).join(", ") || "none configured"}`,
    );
    this.name = "AllProvidersFailedError";
  }
}

export class AttemptTimeoutError extends Error {
  constructor(ms: number) {
    super(`No response within ${ms} ms`);
    this.name = "AttemptTimeoutError";
  }
}

export interface PolicyOptions {
  timeoutMs?: number;
  retriesOn5xx?: number;
  log?: LlmLogger;
  /** Caller's signal, e.g. the client disconnecting. Aborting it stops everything. */
  signal?: AbortSignal;
}

/**
 * Runs `attempt` against each provider in order.
 * - 5xx / network error: retry the same provider (once by default), then fall back
 * - invalid JSON from a structured call: same as 5xx, because a second try is often fine
 * - 429 (quota): fall back at once; retrying only burns time and quota
 * - timeout or any other error: fall back
 * The timeout covers the attempt promise only. For streams, resolve it at the first token:
 * after that the answer is committed to one provider.
 */
export async function withFallback<T>(
  providers: LlmProvider[],
  attempt: (provider: LlmProvider, signal: AbortSignal) => Promise<T>,
  options: PolicyOptions = {},
): Promise<{ value: T; provider: LlmProvider }> {
  const {
    timeoutMs = LLM_POLICY.firstTokenTimeoutMs,
    retriesOn5xx = LLM_POLICY.retriesOn5xx,
    log = consoleLogger,
    signal,
  } = options;
  const records: AttemptRecord[] = [];

  for (const provider of providers) {
    for (let attemptNo = 1; attemptNo <= retriesOn5xx + 1; attemptNo++) {
      signal?.throwIfAborted();
      const timeout = new AbortController();
      const timer = setTimeout(() => timeout.abort(new AttemptTimeoutError(timeoutMs)), timeoutMs);
      const combined = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
      const started = Date.now();
      try {
        const value = await Promise.race([
          attempt(provider, combined),
          rejectOnAbort(timeout.signal),
        ]);
        log(entry(provider, attemptNo, "ok", started));
        return { value, provider };
      } catch (error) {
        if (signal?.aborted) throw error;
        const { outcome, statusCode } = classify(error, timeout.signal.aborted);
        log(entry(provider, attemptNo, outcome, started, statusCode));
        records.push({ provider: provider.name, outcome, statusCode });
        if (outcome !== "server_error" && outcome !== "invalid_output") break; // fall back to the next provider
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new AllProvidersFailedError(records);
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

export function classify(
  error: unknown,
  timedOut = false,
): { outcome: AttemptOutcome; statusCode?: number } {
  if (timedOut || error instanceof AttemptTimeoutError) return { outcome: "timeout" };
  if (NoObjectGeneratedError.isInstance(error)) return { outcome: "invalid_output" };
  const statusCode = readStatusCode(error);
  if (statusCode === 400 && isRejectedJson(error)) return { outcome: "invalid_output", statusCode };
  if (statusCode === 429) return { outcome: "rate_limited", statusCode };
  if (statusCode === 408) return { outcome: "timeout", statusCode };
  if (statusCode !== undefined && statusCode >= 500) return { outcome: "server_error", statusCode };
  if (statusCode === undefined && isNetworkError(error)) return { outcome: "server_error" };
  return { outcome: "error", statusCode };
}

/** Groq checks the model's JSON itself and answers 400 when it does not fit the schema. */
function isRejectedJson(error: unknown): boolean {
  const body = (error as { responseBody?: unknown }).responseBody;
  return typeof body === "string" && body.includes('"json_validate_failed"');
}

function readStatusCode(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    const code = (error as { statusCode: unknown }).statusCode;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}

function isNetworkError(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error && /fetch failed|ECONN|ETIMEDOUT/i.test(error.message))
  );
}

function entry(
  provider: LlmProvider,
  attempt: number,
  outcome: AttemptOutcome,
  started: number,
  statusCode?: number,
) {
  return {
    event: "llm_attempt" as const,
    provider: provider.name,
    model: provider.modelId,
    attempt,
    outcome,
    latencyMs: Date.now() - started,
    ...(statusCode !== undefined && { statusCode }),
  };
}
