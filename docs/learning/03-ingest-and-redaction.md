# 03. Offline ingest: redact first, then let the LLM structure

## The idea in plain words

**Ingest** turns messy sources (six CV PDFs, each tailored to a role) into the clean,
structured knowledge base the bot uses. It runs **offline**, on Syed's machine, never at
request time and never in CI.

**Analogy:** a newspaper desk. A legal reader blacks out what must never be printed (ID
numbers, salary). Then a sub-editor merges six versions of the story into one draft. The
editor in chief signs it off before it goes to print. Here: `redact()` is the legal
reader, Gemini is the sub-editor, and Syed's review (#6) is the sign-off.

```mermaid
flowchart LR
    PDF[knowledge/source/*.pdf<br/>git-ignored] --> X[unpdf: extract text]
    X --> R[redact: local, deterministic<br/>ID, salary, personal lines]
    R -->|counts only| REP[report]
    R -->|redacted text only| G[Gemini structured output<br/>temperature 0, Zod schema]
    G --> D[knowledge/*.draft.yaml<br/>git-ignored]
    D --> V[validate with the real loader<br/>+ token budget]
    D --> S{Syed reviews #6}
```

## Why we did it this way

- **Redaction is code, not an LLM**, and it runs **before** any text leaves the machine.
  A model can't guarantee it removed something; a tested regex can. Rules are
  conservative but avoid false positives that hurt a developer CV ("Passport.js",
  "salary processing module").
- **Reports hold counts, never values**, or the log would leak what it removed.
- **Structured output**: the model fills a schema (`generateText` + `Output.object`) at
  temperature 0, instead of free text we'd have to parse. Gemini supports only part of
  JSON Schema, so the model gets a lenient schema and our strict Zod schemas validate
  afterwards: *the model proposes, the code verifies*.
- **Drafts, not finals**: `*.draft.yaml` is git-ignored and skipped by the loader, so an
  LLM mistake can't reach production without human review.
- **Testing without a real model**: a mock model (`MockLanguageModelV4`) and a generated
  synthetic PDF test the whole pipeline. The key assertion: a fake NID in the PDF never
  appears in what the model receives.

Result on the real CVs: about 9.6k tokens of redacted text sent to the model. The six
CVs contained no ID, salary or personal-detail data, so the redaction layer is a safety net.

## Interview questions

1. **How do you keep PII out of an LLM pipeline?** Minimise and redact before the data
   leaves your boundary, with deterministic code and tests (positives and near-misses);
   log counts, not values; keep raw sources out of version control.
2. **Why structured output instead of parsing free text?** The schema constrains the
   model's answer, gives typed data and makes validation possible. Still validate on your
   side, because providers support different schema subsets and models can still be wrong.
3. **How do you test code that calls an LLM?** Put the model behind an interface and use a
   mock in unit tests; assert on what you *send* (privacy, prompt content) as well as what
   you do with the response. Test real model quality separately, with evals.
