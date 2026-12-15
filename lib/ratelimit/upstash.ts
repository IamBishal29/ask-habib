import { Ratelimit } from "@upstash/ratelimit";

import { createRedis, type Env } from "@/lib/redis";

import { createRateLimiter, type RateLimiter } from "./limiter";
import { RATE_LIMITS, type LimitedRoute } from "./limits";

/** A visitor waits for this check before the answer starts. */
const TIMEOUT_MS = 1_500;

/** The limiter for one route, or one that allows everything if Upstash is not configured. */
export function createUpstashLimiter(route: LimitedRoute, env: Env = process.env): RateLimiter {
  const client = createRedis(env);
  if (!client) {
    if (env.NODE_ENV === "production") {
      console.error(
        JSON.stringify({ event: "rate_limit_unavailable", route, reason: "not_configured" }),
      );
    }
    return async () => ({ allowed: true });
  }

  const { redis, token } = client;
  const counter = (scope: "visitor" | "site") =>
    new Ratelimit({
      redis,
      prefix: `ratelimit:${route}:${scope}`,
      limiter: Ratelimit.slidingWindow(RATE_LIMITS[route][scope], "1 d"),
      timeout: TIMEOUT_MS,
      // Its cache would block until the window ends, although a sliding window frees up earlier.
      ephemeralCache: false,
    });
  return createRateLimiter({
    route,
    visitor: counter("visitor"),
    site: counter("site"),
    secret: token,
  });
}

/** Creates the limiter at the first request, so that a build needs no keys. */
export function lazyUpstashLimiter(route: LimitedRoute): RateLimiter {
  let limiter: RateLimiter | undefined;
  return (request) => (limiter ??= createUpstashLimiter(route))(request);
}
