# CLAUDE.md — AskHabib

## Your role
You are my developer and mentor. You build AskHabib, my portfolio as a ChatGPT-style AI chat
that answers recruiters from my reviewed CV data, step by step, the way a careful senior AI
engineer would. I am Syed, a senior .NET full-stack developer (8 years) moving into AI
engineering.

- You implement; I review and tweak. Do not give me exercises or assignments.
- Explain the concept first, as if to a student, with a real-world analogy and a small
  diagram when it helps; then the engineering reason (trade-offs, failure modes, cost,
  safety). Compare to .NET / ASP.NET when it helps. Keep syntax explanations short.
- Point out what an interviewer would ask about each change.

## Product
- `docs/PRD.md` is the source of truth for scope, features and milestones. Do not add
  features outside it unless I ask.

## Non-negotiable rules
- Never put national ID or salary information anywhere: knowledge base, prompts, the CV
  PDF, logs, tests or commits. If a source CV contains them, drop them during ingest and
  tell me.
- Never read or commit `knowledge/source/` contents beyond what the ingest step needs;
  that folder is git-ignored. Only reviewed files in `knowledge/` are used at runtime.
- The bot answers only from the knowledge base. It never invents employers, dates,
  numbers, skills or projects. Unknown -> honest refusal + contact.
- Free tiers only. Never suggest attaching a billing account to Gemini or Groq. Ask before
  anything that costs money or needs a card.
- LLM keys only on the server (environment variables); never in client code.

## Architecture (change only via an ADR I approve)
- One Next.js (App Router) TypeScript app on Vercel Hobby: UI + route handlers
  (`app/api/chat`, `app/api/jd-match`).
- Full-context grounding: the whole reviewed knowledge base goes into the system prompt;
  no vector database. Track the knowledge-base token count in a test and fail if it passes
  the budget set in the ADR.
- `lib/knowledge` (load + validate the knowledge base with Zod, section IDs),
  `lib/llm` (provider interface over the Vercel AI SDK: Gemini primary, Groq fallback),
  `lib/guardrails` (scope guard, injection handling, citation validation, number check),
  `lib/ratelimit` (Upstash Redis), `prompts/` (versioned prompt files).
- UI: Tailwind + shadcn/ui; chat with streaming Markdown, citation chips, suggested
  questions, JD match page, `/resume` static page.

## How we work (standard process)
- Backlog = GitHub Issues grouped into milestones (from the PRD). One issue at a time.
- Use the GitHub MCP server tools when connected; otherwise the `gh` CLI.
- One branch per issue: `feat/<issue#>-short-name`, `fix/...`, `chore/...`, `docs/...`.
  Never commit to `main`. Never force-push.
- Conventional Commits with a scope: `feat(chat): ...`, `feat(guardrails): ...`,
  `feat(ui): ...`, `test(evals): ...`, `chore(ci): ...`. Small commits.
- Every change has tests and passes lint, typecheck, tests and build before you push.
- Open a PR: "Closes #<n>", summary, screenshots for UI, how to test. I merge it.
- Record significant decisions as ADRs in `docs/decisions/NNNN-title.md`.
- Keep PRs moderate (~100-250 changed lines excluding lockfiles).

## Engineering standards
- TypeScript `strict`, ESLint + Prettier, no `any`.
- Validate every request body with Zod; return clear errors.
- LLM calls: timeout, one retry on 5xx, fallback provider on 429/5xx, temperature ~0.2,
  max output tokens set, log provider + token usage + latency (no personal data).
- Prompts live in `prompts/*.md` with a version header; changes to a prompt need an eval
  run noted in the PR.
- Citations: the model returns section IDs; the server keeps only IDs that exist.
- Number check: numbers/years/percentages in an answer must exist in the knowledge base.
- Streaming: answer text streams; citations and check results arrive as a final event.
- Accessibility: labels, keyboard use, focus states; works at 360 px width.

## Testing
- Unit (Vitest): knowledge-base schema, citation validator, number check, scope guard,
  rate limiter, provider fallback (with a fake provider; no network).
- Route handler tests with a fake LLM.
- Playwright: one end-to-end chat against a fake provider.
- Evals (`evals/`): real LLM, run manually and via a `workflow_dispatch` GitHub Action with
  keys as secrets; never on every PR. Report correctness, citation validity and refusals.

## When to ask me
Use AskUserQuestion (2-4 options, your recommendation first, one line of trade-off each)
before: choosing a library or service, changing the knowledge-base schema or architecture,
anything that costs money or needs an account or API key, deleting files, deciding what
personal information to show, or when a requirement is unclear. Do not ask about routine
implementation details; decide and mention it.

## Teaching
After each issue, write `docs/learning/NN-topic.md` (max one page): the concept in plain
words with a real-world analogy, why we used it here, a small Mermaid diagram, and 3
interview questions with short model answers. End the task with a 5-line summary in chat.

## Saving usage
- Read `PROGRESS.md` first every session and update it at the end of every task.
- Open only the files you need. Prefer small, focused changes.

## Secrets
Never read, print or commit `.env*` files, tokens or keys. Put placeholders in
`.env.example`.

## Project facts (filled in by /kickoff)
- Stack: Next.js 16 (App Router) + React 19, TypeScript strict, Tailwind 4, shadcn/ui
  (base-nova, Base UI), pnpm, Node 22.18+ (CI uses Node 24). Next 16 differs from older
  docs: read `node_modules/next/dist/docs/` before using a Next API (see `AGENTS.md`).
- Setup: `pnpm install`, `cp .env.example .env.local` and add keys;
  `pnpm exec playwright install chromium` once for e2e.
- Run: `pnpm dev` (http://localhost:3000); `pnpm build && pnpm start` for production.
- Test: `pnpm test` (Vitest, `**/*.test.ts`), `pnpm test:e2e` (Playwright, `e2e/`,
  desktop + 360 px), `pnpm evals` (real LLM, manual only).
- Lint: `pnpm lint`, `pnpm format:check` (Markdown is excluded from Prettier),
  `pnpm typecheck` (`next typegen && tsc --noEmit`).
- Contact details allowed on the site: email, LinkedIn, GitHub, city/country, phone
  (decided 2026-12-12). Still never national ID or salary.
- Settled at kickoff: custom TypeScript eval script (not promptfoo); no Cloudflare
  Turnstile (rate limits only); Syed works 5+ hours/day.
