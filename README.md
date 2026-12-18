# AskHabib

A ChatGPT-style portfolio: recruiters ask about **Syed Ahasan Habib**'s experience and
projects and get short, streamed answers grounded **only** in his reviewed CV data, with
citations. If something is not in the data, the bot says so and offers contact details.

**Live:** _coming soon (Vercel)_

It is also an AI engineering showcase:

- **Full-context grounding** instead of RAG: the whole reviewed knowledge base goes into
  the prompt, within a token budget enforced in CI
- **Citation validation**: the model cites section IDs; the server keeps only real ones
- **Number check**: every number, year and percentage must exist in the knowledge base
- **Guardrails**: scope guard, prompt-injection handling, honest refusals
- **Provider fallback**: Groq, falling back to Gemini Flash on 429/5xx (free tiers only)
- **Rate limiting** with Upstash Redis, and an **eval suite** run on demand

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision records in
[docs/decisions/](docs/decisions/). Scope: [docs/PRD.md](docs/PRD.md).

Stack: Next.js (App Router) · TypeScript · Tailwind + shadcn/ui · Vercel AI SDK · Zod ·
Vitest · Playwright · GitHub Actions · Vercel Hobby.

## Quick start

Needs Node.js 22.18+ and pnpm.

```bash
pnpm install
cp .env.example .env.local   # add your free-tier keys
pnpm dev                     # http://localhost:3000
```

| Task                                                            | Command                           |
| --------------------------------------------------------------- | --------------------------------- |
| Lint / format check                                             | `pnpm lint` / `pnpm format:check` |
| Typecheck                                                       | `pnpm typecheck`                  |
| Unit tests                                                      | `pnpm test`                       |
| End-to-end (first run: `pnpm exec playwright install chromium`) | `pnpm test:e2e`                   |
| Build                                                           | `pnpm build`                      |
| Evals (real LLM, needs keys)                                    | `pnpm evals`                      |

## Project layout

```
app/              UI and route handlers (app/api/chat, app/api/jd-match)
lib/knowledge     load + validate the knowledge base (Zod), section IDs
lib/llm           provider interface: Groq primary, Gemini fallback
lib/guardrails    scope guard, injection handling, citation + number checks
lib/ratelimit     Upstash Redis rate limits
lib/questions     anonymous question log, read with `pnpm questions`
prompts/          versioned prompt files
knowledge/        reviewed knowledge base (knowledge/source/ is git-ignored)
evals/            eval cases and runner
scripts/          offline scripts (ingest)
e2e/              Playwright tests
```

## Deploy (Vercel Hobby)

In Vercel: Add New -> Project -> import `ask-habib` from GitHub -> add the variables from
`.env.example` as Environment Variables -> Deploy. Every PR then gets a preview link and
`main` deploys to production. Free tiers only: no billing account on Gemini or Groq.
Variables per environment, the smoke check (`pnpm smoke <url> --production`) and rollback:
[docs/deploy.md](docs/deploy.md).

## License

MIT
