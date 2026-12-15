import { z } from "zod";

import { failureResponse, parseBody, rateLimitedResponse } from "@/lib/api/http";
import { asData } from "@/lib/guardrails/injection";
import { consoleGuardLogger, flagInjection, type GuardLogger } from "@/lib/guardrails/log";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import { completeObject, createJsonProviders, type LlmLogger, type LlmProvider } from "@/lib/llm";
import { buildJdMatchPrompt, type SystemPrompt } from "@/lib/prompts";
import { lazyUpstashLimiter, type RateLimiter } from "@/lib/ratelimit";

import { JD_LIMITS } from "./types";
import { assessmentSchema, verifyAssessment } from "./verify";

export const JD_MAX_OUTPUT_TOKENS = 900; // ADR 0002

const jdMatchRequestSchema = z.strictObject({
  jobDescription: z.string().trim().min(JD_LIMITS.minChars).max(JD_LIMITS.maxChars),
});

export interface JdMatchGrounding {
  kb: KnowledgeBase;
  prompt: SystemPrompt;
}

export interface JdMatchDeps {
  providers: () => LlmProvider[];
  grounding: () => Promise<JdMatchGrounding>;
  limiter: RateLimiter;
  log?: LlmLogger;
  guardLog?: GuardLogger;
}

/** POST /api/jd-match: validate, let the model assess, keep only what the evidence supports. */
export function createJdMatchHandler(deps: JdMatchDeps) {
  return async function POST(request: Request): Promise<Response> {
    const body = await parseBody(request, jdMatchRequestSchema);
    if (!body.ok) return body.response;
    // After validation, so that a malformed request does not cost the visitor a question.
    const limit = await deps.limiter(request);
    if (!limit.allowed) return rateLimitedResponse(limit);
    try {
      const { jobDescription } = body.data;
      flagInjection("jd-match", jobDescription, deps.guardLog ?? consoleGuardLogger);
      const { kb, prompt } = await deps.grounding();
      const assessment = await completeObject(
        deps.providers(),
        {
          ...prompt,
          prompt: asData("job_description", jobDescription),
          schema: assessmentSchema,
          maxOutputTokens: JD_MAX_OUTPUT_TOKENS,
        },
        { signal: request.signal, log: deps.log },
      );
      return Response.json(verifyAssessment(assessment, jobDescription, kb));
    } catch (error) {
      return failureResponse(error, request, "jd_match");
    }
  };
}

let cached: Promise<JdMatchGrounding> | undefined;

/** Loads the knowledge base and prompt once per server instance; a failed load is retried. */
function loadGrounding(): Promise<JdMatchGrounding> {
  cached ??= loadKnowledgeBase()
    .then(async (kb) => ({ kb, prompt: await buildJdMatchPrompt(kb) }))
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}

export const defaultJdMatchDeps: JdMatchDeps = {
  providers: () => createJsonProviders(),
  grounding: loadGrounding,
  limiter: lazyUpstashLimiter("jd-match"),
};
