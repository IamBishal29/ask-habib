import type { z } from "zod";

import { AllProvidersFailedError } from "@/lib/llm";
import type { RateLimitDecision } from "@/lib/ratelimit";

export type ApiErrorCode = "invalid_request" | "rate_limited" | "ai_busy" | "internal_error";

/** JSON body of every non-200 response. */
export interface ApiError {
  error: { code: ApiErrorCode; message: string; issues?: string[] };
}

function errorResponse(status: number, code: ApiErrorCode, message: string, issues?: string[]) {
  const body: ApiError = { error: { code, message, ...(issues && { issues }) } };
  return Response.json(body, { status });
}

type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: Response };

/** Validates a JSON body. On failure, returns the 400 response that lists every problem. */
export async function parseBody<T>(request: Request, schema: z.ZodType<T>): Promise<ParsedBody<T>> {
  const invalid = (issues: string[]) => ({
    ok: false as const,
    response: errorResponse(400, "invalid_request", "The request is not valid.", issues),
  });
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return invalid(["body: must be valid JSON"]);
  }
  const result = schema.safeParse(json);
  if (result.success) return { ok: true, data: result.data };
  return invalid(result.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`));
}

const LIMIT_MESSAGES = {
  visitor: "You have reached the daily limit for this free service. Please try again later.",
  site: "This free service has reached its daily limit for all visitors. Please try again later.",
};

/** 429 for a blocked request. The UI adds the resume and contact details, as for every error. */
export function rateLimitedResponse({
  scope,
  retryAfterSeconds,
}: Extract<RateLimitDecision, { allowed: false }>): Response {
  const response = errorResponse(429, "rate_limited", LIMIT_MESSAGES[scope]);
  response.headers.set("retry-after", String(retryAfterSeconds));
  return response;
}

/** Covers an outage and a used-up quota, because the providers do not tell us when to return. */
const AI_BUSY_MESSAGE = "No AI service can answer right now. Please try again in a few minutes.";

/** Turns an exception into a response that gives nothing away. `route` names it in the log. */
export function failureResponse(error: unknown, request: Request, route: string): Response {
  if (request.signal.aborted) return new Response(null, { status: 499 }); // client left
  if (error instanceof AllProvidersFailedError) {
    // No attempt at all means no API key: a setup mistake that would otherwise look like traffic.
    if (error.attempts.length === 0) console.error(`${route}_error no_llm_provider_configured`);
    return errorResponse(503, "ai_busy", AI_BUSY_MESSAGE);
  }
  // Name only: messages of unexpected errors could contain user text.
  console.error(`${route}_error ${error instanceof Error ? error.name : "unknown"}`);
  return errorResponse(500, "internal_error", "Something went wrong.");
}
