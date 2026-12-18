# 23. Environments, preview deployments and smoke checks

## The concept

One codebase runs in several **environments**: your machine, a preview per pull request, and
production. The code is the same; the configuration (keys, URLs, whether search engines may index
it) differs, and lives in the platform, not in the code. A **smoke check** is a short test against
the deployed site that answers one question: is it up and wired correctly?

**Analogy:** a restaurant. The test kitchen (your laptop), a tasting table for the owner (preview)
and the dining room (production). Each room has its own key cabinet. Before the doors open, the head
chef tastes each dish once: that is the smoke check, not a full inspection.

```mermaid
flowchart LR
    PR[pull request] --> P[Preview<br/>own URL, noindex,<br/>Vercel Authentication]
    M[merge to main] --> PROD[Production<br/>public, indexable]
    PROD --> S[pnpm smoke --production]
    S -->|free| F[pages, CV, canonical, robots,<br/>APIs reject junk with 400]
    S -->|--ask| A[one real cited answer]
```

## Why we did it this way

- **Secrets per environment, server only.** Like `appsettings.Production.json`, but the values live in
  Vercel instead of a file, and nothing is prefixed `NEXT_PUBLIC_`, so nothing reaches the browser.
- **Previews are guarded too.** They share the free quotas, so they keep Vercel Authentication and the
  Upstash rate limits. Otherwise a leaked preview link becomes an unmetered path to the keys.
- **Previews send `noindex`, and their canonical link points to production.** A preview URL must never
  compete with the real site in search results.
- **The smoke check costs nothing by default.** It sends `{}` to the APIs: validation runs before the
  rate limiter and the LLM, so a 400 proves the function works without spending quota. The real
  question is opt-in (`--ask`).
- **The checks take a `fetch` as a parameter** (like injecting an `HttpMessageHandler`), so their logic
  is unit-tested with a fake site. Run against the local production build, the check caught a
  `localhost` canonical link before any real deploy.
- **Serverless:** each request may start a fresh function with a time limit (`maxDuration`). Nothing
  survives in memory, which is why limits and logs are in Redis.

## Interview questions

1. **How do you manage secrets across environments?**
   As environment variables in the platform, scoped per environment, read only on the server. Never in
   code, the repo or the client bundle; `.env.example` holds placeholders only.
2. **What is the difference between a smoke test and an end-to-end test?**
   E2E tests the behaviour in CI against controlled fakes. A smoke test runs against the real deployment,
   checks that it is up and configured, and must be fast and cheap enough to run after every deploy.
3. **Your deploy is broken in production. What do you do first?**
   Roll back to the last good deployment (Vercel Instant Rollback) to stop the damage, then fix forward
   with a normal pull request and a test that would have caught it.
