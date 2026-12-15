import type { LimitedRoute } from "./limits";
import { visitorKey } from "./visitor";

/** Counts one request for a key. `Ratelimit` from @upstash/ratelimit fits; tests use a fake. */
export interface Counter {
  limit(key: string): Promise<{ success: boolean; reset: number; reason?: string }>;
}

export type RateLimitDecision =
  { allowed: true } | { allowed: false; scope: "visitor" | "site"; retryAfterSeconds: number };

/** Never throws, so a broken limiter cannot take the site down. */
export type RateLimiter = (request: Request) => Promise<RateLimitDecision>;

/** Has no field for an IP or its hash, so neither can be logged by accident. */
export type RateLimitLogEvent =
  | { event: "rate_limited"; route: LimitedRoute; scope: "visitor" | "site" }
  | { event: "rate_limit_unavailable"; route: LimitedRoute; reason: string };

interface LimiterOptions {
  route: LimitedRoute;
  visitor: Counter;
  site: Counter;
  /** Keys the visitor hash. */
  secret: string;
  log?: (event: RateLimitLogEvent) => void;
}

export function createRateLimiter({
  route,
  visitor,
  site,
  secret,
  log = (event) => console.warn(JSON.stringify(event)),
}: LimiterOptions): RateLimiter {
  return async function check(request) {
    try {
      // The visitor first: someone who is already blocked must not use up the site's supply.
      const scopes = [
        { scope: "visitor", counter: visitor, key: visitorKey(request, secret) },
        { scope: "site", counter: site, key: "all" },
      ] as const;
      for (const { scope, counter, key } of scopes) {
        const { success, reset, reason } = await counter.limit(key);
        // The library allows the request when Redis is too slow. Make that visible.
        if (reason === "timeout") log({ event: "rate_limit_unavailable", route, reason });
        if (success) continue;
        log({ event: "rate_limited", route, scope });
        const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        return { allowed: false, scope, retryAfterSeconds };
      }
    } catch (error) {
      // Fail open (ADR 0007). Name only: the message could contain the request to Redis.
      const reason = error instanceof Error ? error.name : "unknown";
      log({ event: "rate_limit_unavailable", route, reason });
    }
    return { allowed: true };
  };
}
