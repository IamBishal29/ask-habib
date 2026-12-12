---
name: kickoff
description: One-time project kickoff for AskHabib - confirm open choices, write the architecture, scaffold the Next.js app with CI, and create the GitHub backlog.
---

1. Read CLAUDE.md, PROGRESS.md and docs/PRD.md. Scope, stack, hosting and models are
   decided; do not re-ask them.
2. Ask me with AskUserQuestion, at most 4 questions in total, only about open choices,
   e.g.: promptfoo vs a custom eval script, whether to add Cloudflare Turnstile in M4,
   whether my phone number / city appear on the site, hours per day I have.
3. Write `docs/ARCHITECTURE.md` with Mermaid diagrams (components, request flow with
   guardrails and fallback, ingest flow) and ADRs:
   `0001-stack.md` (Next.js + Vercel vs FastAPI; alternatives considered),
   `0002-full-context-not-rag.md` (with the token budget),
   `0003-free-llm-providers.md` (Gemini primary, Groq fallback, no billing accounts).
4. Scaffold, in a `chore/kickoff-scaffold` branch:
   - Next.js App Router + TypeScript (strict) with pnpm, Tailwind, shadcn/ui, ESLint,
     Prettier, Vitest with one passing test, Playwright installed with one smoke test.
   - Folders: `lib/knowledge`, `lib/llm`, `lib/guardrails`, `lib/ratelimit`, `prompts/`,
     `knowledge/` (with `knowledge/source/` git-ignored), `evals/`, `scripts/`.
   - `.env.example` with GEMINI_API_KEY, GROQ_API_KEY, UPSTASH_REDIS_REST_URL,
     UPSTASH_REDIS_REST_TOKEN placeholders.
   - `README.md` (what it is, live link placeholder, architecture link, quick start).
   - `.github/workflows/ci.yml`: on pull_request and push to main: pnpm install
     --frozen-lockfile, lint, typecheck, test, build.
   - `.github/workflows/evals.yml`: workflow_dispatch only, uses the API keys as secrets.
   - `.github/pull_request_template.md`.
5. Draft the milestones from the PRD (M1-M5), 3-6 small issues each (goal, acceptance
   criteria, "concepts you'll learn", "interview angle"). Show me the list; after I
   approve, create labels, milestones and issues.
6. Write `docs/learning/00-how-we-work.md` (git flow, PRs, CI, ADRs, Vercel previews).
7. Fill "Project facts" in CLAUDE.md and update PROGRESS.md.
8. Commit, push, open the PR(s), and give me the links.
