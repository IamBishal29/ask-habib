# 16. Rate limiting

## The idea in plain words

- **Rate limit**: how many requests someone may make in a period.
- **Fixed window**: the counter resets at a set time. Simple, but someone can use a full quota at
  23:59 and another at 00:01.
- **Sliding window**: counts roughly the last 24 hours, wherever you are in the day.
- **Fail open / fail closed**: what happens if the limiter itself breaks. Open lets people in,
  closed keeps them out.

**Analogy:** a café gives away 60 free coffees a day. "15 per person" stops one greedy guest but
not a full bus. "60 in total" protects the beans but lets one guest drink them all. You need both.

```mermaid
flowchart LR
    R[request] --> V{valid?}
    V -->|no| E400[400, costs nothing]
    V -->|yes| P{"visitor<br/>under 15?"}
    P -->|no| E429[429 + resume link]
    P -->|yes| S{"site<br/>under 60?"}
    S -->|no| E429
    S -->|yes| L[LLM]
    P -.->|Redis down| L
```

## Why we did it this way

- **Redis, not memory.** Vercel runs many instances and each would count alone. ASP.NET Core's
  `AddRateLimiter` has the same limit: it counts per process.
- **The count must be atomic.** "Read, compare, add one" in three steps lets two simultaneous
  requests both pass. Upstash runs it as one script inside Redis.
- **The visitor is checked first.** Otherwise a blocked script would still use up the site's count.
- **Fail open.** A broken limiter can cost us a day's quota but never money, so staying online wins.
  For a paid API or a login form I would choose differently.
- **A keyed hash.** There are only 4 billion IPv4 addresses, so a plain hash can be reversed by
  trying them all. With a secret key (HMAC) that fails.
- **IPv6 by network.** One connection owns a huge range of addresses. Counting single addresses
  would give an attacker endless visitors.

Reading the library paid off: its default cache would have blocked a visitor for up to 24 hours,
and on a timeout it silently allows the request. We turned the first off and log the second.

## Interview questions

1. **Why a global cap too?** Per-IP limits do not stop many addresses at once. A global cap bounds
   the total, whoever is asking.
2. **What happens if Redis is down?** We let requests through and log it, because the worst case is
   a used-up free quota. If each call cost money, I would fail closed.
3. **Is a hashed IP anonymous?** No, it is pseudonymous: the same visitor still gets the same key.
   Ours expires after about two days and cannot be reversed without the secret.
