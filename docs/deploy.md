# Deploy and smoke check

AskHabib runs on Vercel Hobby (free, no card). Every pull request gets a preview deployment and
`main` deploys to production.

## One-time setup (dashboard)

1. Sign in at vercel.com with GitHub. Add New -> Project -> import `ask-habib`. Framework: Next.js,
   install command `pnpm install`; keep the other defaults.
2. Before the first deploy, add the environment variables below (Settings -> Environment Variables).
3. Deploy. Note the production URL (`https://<project>.vercel.app`).
4. Settings -> Deployment Protection: keep **Vercel Authentication** on for previews (the Hobby
   default), so only you can open preview links.
5. Run the smoke check (below).

## Environment variables

Server only: none of them starts with `NEXT_PUBLIC_`, so none reaches the browser.

| Variable | Production | Preview | Notes |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | yes | yes | primary provider (ADR 0004) |
| `GEMINI_API_KEY` | yes | yes | fallback provider; free tier, never a billing account |
| `UPSTASH_REDIS_REST_URL` | **required** | yes | rate limits (ADR 0007) and question log (ADR 0008) |
| `UPSTASH_REDIS_REST_TOKEN` | **required** | yes | without both, the limits are off: do not go public |
| `SITE_URL` | only with a custom domain | no | e.g. `https://askhabib.dev`; otherwise Vercel's production domain is used |
| `GROQ_MODEL`, `GEMINI_MODEL`, `GROQ_JSON_MODEL` | optional | optional | only to override the defaults in `lib/llm` |
| `GROQ_TEST_URL` | **never** | **never** | end-to-end tests only; the app refuses a non-localhost value |

- Previews share the same free quotas as production. They are protected by Vercel Authentication and
  rate-limited by the same Upstash database; the question log keeps them apart by `VERCEL_ENV`.
- Vercel sets `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL` itself. Only production may be indexed
  by search engines; previews send `noindex`.
- A changed variable applies to the next deployment: redeploy after editing one.

## Smoke check

Run after every production deploy:

```
pnpm smoke https://<project>.vercel.app --production
pnpm smoke https://<project>.vercel.app --production --ask   # once, after the first deploy
```

| Check | Why |
| --- | --- |
| Home, resume and JD match pages, CV return 200 | the build and the static files shipped |
| Canonical link is absolute https | `metadataBase` is set; not `localhost` |
| Production can be indexed (`--preview`: cannot) | `noindex` is only on previews |
| Both APIs answer `{}` with 400 | functions run and validate; costs no LLM call or allowance |
| `--ask`: one question gets a cited, non-refused answer | keys, knowledge base and prompt are bundled. Uses quota and one of your 15 daily questions |

Then, in Vercel -> Logs, check that no `rate_limit_unavailable` or `no_llm_provider_configured`
event appears.

## Rollback

Vercel -> Deployments -> pick the last good production deployment -> **Instant Rollback**. Then revert
the bad commit on `main` with a pull request, as usual.

## Limits to know (Hobby)

- Route handlers set `maxDuration = 60` seconds (worst case before the first token, ADR 0003).
- Functions keep nothing in memory between requests: limits and logs live in Upstash.
- Hobby is for non-commercial use; a portfolio fits.
