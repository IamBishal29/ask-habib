import { generateText, Output } from "ai";
import type { z } from "zod";

import { consoleLogger, type LlmLogger } from "./log";
import { withFallback, type PolicyOptions } from "./policy";
import { LLM_POLICY, type LlmProvider } from "./providers";

export interface ObjectRequest<T> {
  system: string;
  /** Prompt reference such as "jd-match@1"; required so no call goes unattributed. */
  promptVersion: string;
  prompt: string;
  /** Keep it simple: providers support only a subset of JSON Schema. Check limits afterwards. */
  schema: z.ZodType<T>;
  maxOutputTokens: number;
}

/**
 * Asks for JSON that matches `schema`, with the ADR 0003 policy. The provider constrains the
 * output to the schema and the SDK validates it again. Cut-off or invalid JSON counts as a
 * failed attempt, so the next provider gets a try. The timeout covers the whole answer.
 */
export async function completeObject<T>(
  providers: LlmProvider[],
  request: ObjectRequest<T>,
  options: PolicyOptions = {},
): Promise<T> {
  const baseLog = options.log ?? consoleLogger;
  const log: LlmLogger = (event) => baseLog({ ...event, promptVersion: request.promptVersion });
  const started = Date.now();

  const { value, provider } = await withFallback(
    providers,
    async (p, signal) => {
      const { output, usage } = await generateText({
        model: p.model,
        system: request.system,
        prompt: request.prompt,
        output: Output.object({ schema: request.schema }),
        temperature: LLM_POLICY.temperature,
        maxOutputTokens: request.maxOutputTokens,
        providerOptions: p.providerOptions,
        maxRetries: 0, // our policy owns retries and fallback
        abortSignal: signal,
      });
      return { output, usage };
    },
    { ...options, log },
  );
  log({
    event: "llm_usage",
    provider: provider.name,
    model: provider.modelId,
    inputTokens: value.usage.inputTokens,
    outputTokens: value.usage.outputTokens,
    totalMs: Date.now() - started,
  });
  return value.output;
}
