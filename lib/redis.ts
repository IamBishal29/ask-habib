import { Redis } from "@upstash/redis";

export type Env = Record<string, string | undefined>;

/** The Upstash client, or undefined without keys (local development, tests, CI). */
export function createRedis(env: Env = process.env): { redis: Redis; token: string } | undefined {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env;
  if (!url || !token) return undefined;
  const redis = new Redis({
    url,
    token,
    enableTelemetry: false,
    retry: { retries: 1 },
    signal: () => AbortSignal.timeout(5_000),
  });
  return { redis, token };
}
