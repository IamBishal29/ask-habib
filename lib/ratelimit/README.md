# lib/ratelimit

Daily limits per visitor and for the whole site, in Upstash Redis (ADR 0007).

- `limits.ts`: the numbers
- `limiter.ts`: the rules (visitor first, then site; allow if the store fails). No I/O
- `upstash.ts`: the real counters. Without `UPSTASH_REDIS_REST_URL` and
  `UPSTASH_REDIS_REST_TOKEN` everything is allowed, for local development; in production that is
  also logged as an error
- `visitor.ts`: turns the IP into a keyed hash. The IP itself is never stored or logged

Log events: `rate_limited`, and `rate_limit_unavailable` when a request was not counted.
