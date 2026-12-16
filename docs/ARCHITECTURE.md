# AskHabib architecture

As of 2026-12-12. Scope comes from [PRD.md](PRD.md); decisions are recorded in
[decisions/](decisions/).

## In one paragraph

One Next.js (App Router) TypeScript app on Vercel Hobby serves both the chat UI and the
API route handlers. Each chat request passes rate limiting and input guardrails, then
the **whole reviewed knowledge base** goes into the system prompt (full-context
grounding, no vector database, [ADR 0002](decisions/0002-full-context-not-rag.md)). The
answer streams from Groq, falling back to Gemini Flash on 429/5xx
([ADR 0004](decisions/0004-groq-primary.md)). When the stream ends, the server checks
the cited section IDs and every number in the answer against the knowledge base, then
sends those results as a final event.

## Components

```mermaid
flowchart TB
    subgraph Browser
        UI[Chat UI<br/>streaming Markdown, citation chips,<br/>suggested questions]
        JDUI[JD match page]
        RES[/resume static page/]
    end

    subgraph "Next.js app on Vercel"
        CHAT[app/api/chat]
        JD[app/api/jd-match]
        subgraph lib
            KN[lib/knowledge<br/>load + Zod validate,<br/>section IDs]
            GR[lib/guardrails<br/>scope guard, injection,<br/>citations, number check]
            LLM[lib/llm<br/>provider interface<br/>Vercel AI SDK]
            RL[lib/ratelimit]
        end
        PR[prompts/*.md<br/>versioned]
        KB[(knowledge/*.yaml, *.md<br/>reviewed, committed)]
    end

    GEM[Gemini Flash<br/>free tier]
    GROQ[Groq<br/>free tier]
    UP[(Upstash Redis<br/>free tier)]

    UI --> CHAT
    JDUI --> JD
    RES --> KN
    CHAT --> RL
    JD --> RL
    RL --> UP
    CHAT --> GR
    JD --> GR
    GR --> KN
    CHAT --> LLM
    JD --> LLM
    LLM --> PR
    KN --> KB
    LLM -->|primary| GROQ
    LLM -->|fallback on 429/5xx| GEM
```

| Module | Responsibility | Tested with |
| --- | --- | --- |
| `lib/knowledge` | Load `knowledge/` at build/boot, validate with Zod, expose sections by ID, render the prompt context | Vitest: schema, token budget |
| `lib/llm` | One `LlmProvider` interface over the Vercel AI SDK; Groq primary, Gemini fallback; timeout, one retry on 5xx, usage logging | Vitest with a fake provider |
| `lib/guardrails` | Scope guard (salary, ID, personal, off-topic), prompt-injection handling, citation validation, number check | Vitest |
| `lib/ratelimit` | Per-IP and global daily caps in Upstash Redis; allows requests if Redis fails ([ADR 0007](decisions/0007-rate-limits.md)) | Vitest with a fake store |
| `lib/questions` | Anonymous question log in Upstash Redis; read with `pnpm questions` | Vitest with a fake store |
| `prompts/`, `lib/prompts` | System prompts as Markdown files with a version header; the loader validates it and builds the chat prompt | Vitest; evals |
| `lib/jd-match` | `/api/jd-match` handler; checks the model's quotes against the knowledge base | Route tests with a fake LLM; `pnpm evals:jd` |
| `lib/api` | Shared by the routes: body validation and error responses | Route tests |
| `lib/chat` | `/api/chat` handler: request schema, history trimming, stream events; dependencies are passed in | Route tests with a fake LLM |
| `components/chat` | Chat UI: streamed Markdown, notices, refusal card, composer ([ADR 0005](decisions/0005-chat-ui-libraries.md)) | Component tests; Playwright at 360 px |
| `components/resume`, `app/resume` | Static resume page; each section's anchor is its knowledge-base ID | Anchor test on the real knowledge base; Playwright without JavaScript and in print |
| `app/api/*` | Route handlers: validate body (Zod), orchestrate, stream | Route tests with a fake LLM |

## Chat request flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant R as /api/chat
    participant RL as Rate limiter (Upstash)
    participant G as Guardrails
    participant L as lib/llm
    participant GQ as Groq
    participant GM as Gemini

    B->>R: POST {messages}
    R->>R: Zod validate body (400 on error)
    R->>RL: check per-IP + global cap
    alt over limit
        RL-->>R: blocked
        R-->>B: 429 friendly message + /resume link
    end
    R->>G: scope guard + flag injection patterns in the last user message
    alt out of scope (salary, ID, personal, off-topic)
        G-->>R: decline
        R-->>B: polite refusal + contact (no LLM call)
    end
    R->>L: system prompt + full knowledge base + messages marked as data
    L->>GQ: stream (timeout, temperature 0.2, max tokens)
    alt Groq 429 / 5xx / timeout
        L->>GM: same request (fallback)
        alt Gemini also fails
            L-->>R: both down
            R-->>B: 503 ai_busy: message + resume, CV and contact
        end
    end
    L-->>R: text stream + section IDs
    R-->>B: stream answer text
    R->>G: validate citations (keep known IDs) + number check
    alt unknown number found
        G->>L: regenerate once
        Note over G,L: still unknown, so answer with a caveat
    end
    R-->>B: final event {citations, checks}
    R->>R: log provider, tokens, latency (no personal data)
    R->>R: after the response: store the masked question and its outcome
```

Why the number check runs after streaming: the user sees text immediately. If a figure is not
in the knowledge base, the server asks the model once more, sends a `data-revision` event
(discard the text so far) and streams the new answer. If figures are still unverified, or the
retry cannot start, the final event carries a caveat (settled in #10).

## JD match flow

`POST /api/jd-match` with `{ jobDescription }` (50 to 6,000 characters) returns plain JSON, not
a stream: `{ matches[], notEvidenced[], gaps[], citations[] }`.

1. The model lists the requirements and, for each match, quotes the knowledge base word for word
   (`prompts/jd-match.md`, JSON schema). It has no field for free text about Habib.
2. `lib/jd-match/verify.ts` looks up every quote in the section it names. A match without a quote
   that is really there becomes "not evidenced".
3. A requirement that exactly equals a listed skill or technology is always a match, whatever the
   model said. Listed skills that the job description names but the model skipped are added.

The page `/jd-match` (`components/jd-match`) is static and shows the three lists separately, with
each quote next to a link to its resume section. It never shows a score.

Broken JSON is retried once and then goes to the next provider. See
[ADR 0006](decisions/0006-jd-match-quotes-and-model.md).

## Ingest flow (offline, on Syed's machine)

```mermaid
flowchart LR
    SRC[knowledge/source/<br/>PDF, DOCX, MD<br/>git-ignored] --> ING[pnpm ingest<br/>scripts/ingest.ts]
    ING --> RED[Redact: national ID,<br/>salary, then report<br/>what was dropped]
    RED --> DRAFT[knowledge/*.draft.yaml]
    DRAFT --> REV{Syed reviews<br/>and corrects}
    REV -->|rename to reviewed| KB[knowledge/*.yaml, *.md]
    KB --> VAL[Zod schema +<br/>token-budget test in CI]
    VAL --> APP[Bundled into the app]
```

- Ingest never runs at request time and never runs in CI.
- Only reviewed files (no `.draft.` in the name) are loaded at runtime.
- The token-budget test fails CI if the knowledge base grows past the budget in
  [ADR 0002](decisions/0002-full-context-not-rag.md).

## Cross-cutting rules

- **Secrets**: LLM and Redis keys exist only as server environment variables (Vercel
  project settings, GitHub Actions secrets for evals). Nothing with `NEXT_PUBLIC_`.
- **Privacy**: no national ID or salary data anywhere. Contact details shown on the site:
  email, LinkedIn, GitHub, city/country and phone (Syed's decision, 2026-12-12).
- **Logs**: provider, model, token usage, latency and outcome only. The question log
  stores masked questions for up to 30 days, without IP or identifiers
  ([ADR 0008](decisions/0008-question-log.md)).
- **Cost**: free tiers only; no billing accounts on Gemini or Groq.

## Testing strategy

| Layer | Tool | Network |
| --- | --- | --- |
| Unit (schema, validators, guardrails, rate limiter, fallback) | Vitest | none (fakes) |
| Route handlers | Vitest + fake LLM provider | none |
| End-to-end chat | Playwright, real route and SDK, fake Groq server on localhost (`GROQ_TEST_URL`) | none |
| Evals (~40 cases) | Custom TypeScript script in `evals/` | real LLM, manual or `workflow_dispatch` only |
