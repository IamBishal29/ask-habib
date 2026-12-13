# AskHabib: Product Requirements

As of 2026-12-12 · Syed Ahasan Habib

## Summary

**AskHabib is Syed Ahasan Habib's portfolio as a ChatGPT-style chat. Recruiters ask questions about his
experience and projects and get short answers grounded in his reviewed CV data, with
citations. If the answer is not in the data, the bot says so and offers contact details.**

It is also an AI engineering showcase: grounding, citation validation, hallucination
checks, guardrails, provider fallback, rate limiting and an evaluation suite.

## Users

| User | Goal |
| --- | --- |
| Recruiter / hiring manager | Understand Syed's fit in 2 minutes; check a job description against his profile |
| Syed (owner) | Keep the facts accurate; see what recruiters ask |

## Key design decision: full-context grounding, not RAG

The whole knowledge base (CVs and project notes, roughly 10-20 pages) fits in the model's
context window. So every request sends the full reviewed knowledge base instead of
retrieving chunks from a vector database. This removes retrieval misses and needs no
database. Retrieval stays a documented option (ADR) if the knowledge base grows past a
token budget.

```mermaid
flowchart LR
    CV[CVs PDF/DOCX] --> ING[ingest script, offline]
    ING --> KB[knowledge/*.yaml + *.md]
    KB -->|Syed reviews| KB
    R[Recruiter] --> UI[Chat UI]
    UI --> API[/api/chat/]
    API --> G[Guardrails: rate limit, scope, injection]
    G --> LLM[Groq free tier<br/>fallback: Gemini Flash]
    KB --> LLM
    LLM --> V[Validate citations + numbers]
    V --> UI
```

## Features

| # | Feature | Acceptance criteria |
| --- | --- | --- |
| 1 | Ingest | `pnpm ingest` turns files in `knowledge/source/` into draft YAML/Markdown; Syed reviews; only reviewed files are used at runtime |
| 2 | Chat | ChatGPT/Claude-style UI, streamed Markdown answers, dark/light, mobile friendly; the bot speaks about him in the third person as "Habib" (full name Syed Ahasan Habib) |
| 3 | Suggested questions | Welcome screen with 4-6 starter questions |
| 4 | Citations | Each answer cites knowledge-base section IDs; the server drops unknown IDs; valid ones show as clickable chips |
| 5 | Number/date check | Every number, year and percentage in an answer must appear in the knowledge base; otherwise regenerate once, then answer with a caveat |
| 6 | Honest refusal | Out-of-knowledge questions get "I don't have that information" + contact + CV download |
| 7 | Scope guard | Salary, national ID, personal life and off-topic requests are politely declined |
| 8 | JD match | Recruiter pastes a job description; the bot returns matching skills, honest gaps and the citations behind each point; never claims a skill not in the knowledge base |
| 9 | Download CV / Contact | Always visible; CV is a sanitized PDF in `public/` |
| 10 | Classic résumé page | `/resume` renders the knowledge base statically (no LLM), for SEO and as a fallback |
| 11 | Provider fallback | Groq 429/5xx -> Gemini; both down -> friendly message linking `/resume` |
| 12 | Rate limiting | Per-IP and global daily caps (Upstash Redis free tier); optional Cloudflare Turnstile |
| 13 | Question log | Anonymous log of questions (no IPs) to find gaps in the knowledge base |
| 14 | Evaluation | ~40 cases (25 known answers, 15 traps) run on demand; targets: >= 90% correct, 100% correct refusals |

## Privacy rules (fixed)

- Never include national ID or salary information anywhere (knowledge base, prompts, CV
  PDF, logs, tests).
- Raw source CVs live in `knowledge/source/` and are git-ignored. Only reviewed,
  sanitized files are committed.
- Syed decides during knowledge review whether phone number and address are shown;
  default: professional email, LinkedIn and GitHub only.
- No billing account is attached to the Gemini or Groq projects (free tier can never bill).

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, one app for UI and API.
- Vercel AI SDK for streaming and provider switching; Zod for schemas.
- LLM: Groq (free tier) primary, Gemini Flash (free tier) fallback (ADR 0004).
- Upstash Redis (free tier) for rate limits and the question log.
- Vitest (unit), Playwright (one end-to-end chat), promptfoo or a custom script (evals).
- Hosted on Vercel Hobby (free, personal non-commercial use); GitHub Actions CI.

## Milestones

| Milestone | Scope |
| --- | --- |
| M1 Knowledge base | Schema, ingest script, Syed's reviewed `knowledge/` files |
| M2 Grounded chat API | Prompt, streaming, citations + validation, number check, refusals, provider fallback |
| M3 Chat UI | Chat interface, suggested questions, citation chips, CV download, `/resume`, JD match screen |
| M4 Protection | Rate limiting, Turnstile, scope guard, "AI busy" fallback, question log |
| M5 Quality and launch | Eval suite, CI, Vercel deploy, README with architecture and eval scores, link from iambishal29.github.io |
