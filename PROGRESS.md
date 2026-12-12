# Progress

## Current
- Milestone: M1 Knowledge base
- Issue: #5 Ingest script (PR open, waiting for review)
- Branch: `feat/5-ingest`
- Next step: Syed merges the #5 PR and adds `GEMINI_API_KEY` to `.env.local`; then
  `/next-task` starts #6: run `pnpm ingest`, review drafts together, commit reviewed files

## Done
- Plan agreed (docs/PRD.md): Next.js on Vercel Hobby, Gemini Flash + Groq fallback,
  full-context grounding, JD match included
- Privacy rule: no national ID, no salary info anywhere
- Agent kit added (CLAUDE.md, skills, settings)
- Kickoff: ARCHITECTURE.md, ADRs 0001 (stack), 0002 (full context, KB budget 8,000
  tokens), 0003 (Gemini + Groq, no billing); learning note 00-how-we-work
- #3: Zod schema (strict, prefixed IDs; certifications, languages, awards optional),
  loader skipping drafts, notes as Markdown + front matter; `yaml` + `zod` added
- #4: deterministic Markdown renderer with `[id]` markers, budget constants
  (warn 6,000 / max 8,000), real-KB budget test (skips until #6)
- #5: `pnpm ingest` (unpdf -> local redaction -> Gemini structured output ->
  git-ignored `knowledge/*.draft.yaml`), `--dry-run` mode. Dry run on the 6 CVs: ~9.6k
  tokens, no ID/salary/personal data found (only phone numbers)
- Scaffold: Next.js 16 + TS strict + Tailwind 4 + shadcn/ui, ESLint + Prettier, Vitest,
  Playwright (desktop + 360 px), CI and on-demand evals workflows, PR template, README

## Decisions made (2026-12-12)
- Evals: custom TypeScript script, not promptfoo
- No Cloudflare Turnstile; Upstash rate limits only
- Site may show email, LinkedIn, GitHub, city/country and phone
- Syed works 5+ hours/day
- #3: `yaml` parser, one file per section type, Markdown notes with front matter,
  optional certifications/languages/awards sections
- No AI attribution lines in commits or PRs
- #5: Gemini structured output for ingest, unpdf (PDF only), drop personal details
  (DOB, parents, religion, marital status, nationality, street address); `tsx` for scripts

## Decisions waiting for Syed
- Create free accounts/keys: Gemini (AI Studio), Groq, Upstash, Vercel (sign in with GitHub)
- Add `GEMINI_API_KEY` and `GROQ_API_KEY` as GitHub Actions secrets before M5 evals

## Log
- 2026-12-12: PRD and agent kit created
- 2026-12-12: kickoff: architecture, ADRs, scaffold, CI; labels, milestones and issues #3-#25 created
- 2026-12-12: kickoff PRs #1, #2 merged; #3 schema and loader PR opened
- 2026-12-12: #3 merged; #4 renderer and budget PR opened
- 2026-12-12: #4 merged; #5 ingest PR opened
