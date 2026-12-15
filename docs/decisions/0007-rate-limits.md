# 0007. Daily rate limits in Upstash Redis

- Status: accepted
- Date: 2026-12-15
- Deciders: Syed Ahasan Habib

## Context

Anyone can call `/api/chat` and `/api/jd-match`, and every call uses a small free quota. By
[ADR 0004](0004-groq-primary.md), Groq gives about 60 chat answers a day; Gemini adds 20
requests. Without a billing account abuse cannot cost money, but one script can use up the day for
every recruiter. Vercel runs many short-lived instances, so a counter in memory does not work.

## Decision

| Route | Per visitor | Whole site |
| --- | --- | --- |
| `/api/chat` | 15 in 24 hours | 60 in 24 hours |
| `/api/jd-match` (its own Groq model and quota) | 5 in 24 hours | 30 in 24 hours |

- **Library:** `@upstash/ratelimit` with `@upstash/redis`, sliding window.
- **Order:** validate, then visitor, then site, then LLM. A bad request costs nothing, and a blocked
  visitor does not use up the site's supply.
- **If Upstash fails or takes over 1.5 s, allow the request** and log `rate_limit_unavailable`.
- **Visitor key:** HMAC-SHA256 of the IP, keyed with the Upstash token. IPv6 addresses are cut to
  their /64 network. The IP is neither stored nor logged.
- The library's in-memory cache is off. It blocks until the window ends, up to 24 hours, although a
  sliding window frees up earlier.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **@upstash/ratelimit (chosen)** | Official, atomic script, little code | Two packages | Chosen |
| Own script on `@upstash/redis` | Full control | We maintain the counting | Rejected |
| Fixed window | Simplest | Allows double use around midnight | Rejected |
| Block when Redis fails | Quota always safe | An Upstash outage takes the AI features down | Rejected: no bill is possible |
| 8 or 25 questions per visitor | More people, or longer chats | Blocks keen visitors, or three people use up the day | Rejected |

## Consequences

- People behind one office address share a visitor limit.
- Four heavy visitors can still use up a day of chat. The resume page and contact details stay.
- A limit counts visitor requests, not LLM calls: the number check may call the model twice. The
  provider fallback covers the difference.
- Daily limits do not smooth a burst. Groq's per-minute limits still send a burst to Gemini.
- The limits are constants in `lib/ratelimit/limits.ts`. Change them when a provider quota changes.
- A new Upstash token resets the visitor counts, because it changes the key.
