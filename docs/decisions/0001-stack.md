# 0001. Stack: one Next.js app on Vercel Hobby

- Status: accepted
- Date: 2026-12-12
- Deciders: Syed Ahasan Habib

## Context

AskHabib is a portfolio chat for recruiters. It needs a polished streaming chat UI, two
API endpoints (`/api/chat`, `/api/jd-match`), a static `/resume` page, and hosting that
costs nothing. Traffic is low (a few recruiters per day), and one person builds and runs
it. The project should also show AI engineering skills that employers hire for.

## Decision

One **Next.js (App Router) + TypeScript** app, deployed on **Vercel Hobby**:

- UI and API in the same repo and deployment (route handlers in `app/api/*`).
- **Vercel AI SDK** for streaming and provider switching; **Zod** for validation.
- **Tailwind + shadcn/ui** for the UI.
- **pnpm**, ESLint + Prettier, Vitest, Playwright, GitHub Actions CI.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Next.js on Vercel (chosen)** | One deploy for UI + API; streaming built in; free previews per PR; AI SDK is first-class; TypeScript end to end | Serverless time limits; Hobby is non-commercial only | Best fit |
| Python FastAPI backend + React frontend | Python is the default AI language; rich libraries | Two deployments, two languages, CORS; free Python hosting sleeps (cold starts of 30 s+) | Rejected: more moving parts, no real benefit at this size |
| ASP.NET Core API + React | Syed's strongest stack | Hides the move into the JS/TS AI ecosystem; free .NET hosting is limited | Rejected for this project: the portfolio should show new skills |
| Static site + client-side LLM calls | Simplest | API keys would reach the browser: not acceptable | Rejected |
| Python with LangChain / LlamaIndex | Popular frameworks | Heavy abstractions for a small, full-context app | Rejected: plain code shows more understanding |

## Consequences

- One codebase and one deployment; every PR gets a Vercel preview link.
- Serverless function duration limits apply: answers must stay short (max output tokens
  set) and streaming starts quickly.
- Vercel Hobby is for personal, non-commercial use; a personal portfolio qualifies.
- Revisit if the app needs long-running jobs, a database-heavy backend, or commercial use.

## .NET comparison

Route handlers are like minimal API endpoints (`app.MapPost("/api/chat", ...)`); Zod is like
FluentValidation plus the DTO in one place; `lib/*` modules are like class libraries
referenced by the web project.
