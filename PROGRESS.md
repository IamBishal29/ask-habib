# Progress

## Current
- Milestone: kickoff (before M1)
- Issue: none yet (backlog drafted, waiting for Syed's approval before creating issues)
- Branches: `docs/kickoff-architecture` (PR open), `chore/kickoff-scaffold` (PR open)
- Next step: Syed reviews and merges both kickoff PRs and approves the backlog; then
  Claude creates labels, milestones M1-M5 and issues, and `/next-task` starts M1 #1

## Done
- Plan agreed (docs/PRD.md): Next.js on Vercel Hobby, Gemini Flash + Groq fallback,
  full-context grounding, JD match included
- Privacy rule: no national ID, no salary info anywhere
- Agent kit added (CLAUDE.md, skills, settings)
- Kickoff: ARCHITECTURE.md, ADRs 0001 (stack), 0002 (full context, KB budget 8,000
  tokens), 0003 (Gemini + Groq, no billing); learning note 00-how-we-work
- Scaffold: Next.js 16 + TS strict + Tailwind 4 + shadcn/ui, ESLint + Prettier, Vitest,
  Playwright (desktop + 360 px), CI and on-demand evals workflows, PR template, README

## Decisions made (2026-12-12)
- Evals: custom TypeScript script, not promptfoo
- No Cloudflare Turnstile; Upstash rate limits only
- Site may show email, LinkedIn, GitHub, city/country and phone
- Syed works 5+ hours/day

## Decisions waiting for Syed
- Put source CVs (PDF/DOCX) in `knowledge/source/` before the M1 ingest issue
- Create free accounts/keys: Gemini (AI Studio), Groq, Upstash, Vercel (sign in with GitHub)
- Add `GEMINI_API_KEY` and `GROQ_API_KEY` as GitHub Actions secrets before M5 evals

## Log
- 2026-12-12: PRD and agent kit created
- 2026-12-12: kickoff: architecture, ADRs, scaffold, CI; backlog drafted
