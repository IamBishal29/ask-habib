# 01. Schema validation and stable IDs for the knowledge base

## The idea in plain words

A **schema** is a contract for data: which fields exist, their types and their rules.
**Validation** checks real data against the contract *at the boundary*, before the rest of
the app trusts it.

**Analogy:** passport control. Every passport has the same fields in the same places, so
the officer checks it in seconds. A wrong document is stopped at the desk, not halfway
through the airport. `loadKnowledgeBase()` is the desk: bad YAML stops the app (and CI)
right away, with a message naming the file and field.

```mermaid
flowchart LR
    Y[knowledge/*.yaml<br/>notes/*.md] --> P[parse YAML]
    P --> Z{Zod schema<br/>strict objects}
    Z -->|valid| IDX[index sections by ID<br/>check duplicates + refs]
    Z -->|invalid| ERR[KnowledgeBaseError<br/>all issues at once]
    IDX --> KB[typed KnowledgeBase]
    D[*.draft.*] -. skipped .-> P
```

## Why we did it this way

- **Humans edit this data** (and soon an ingest script drafts it). A typo such as `strat:`
  would silently drop a date; the bot would then refuse, or worse, guess. Now it is an error.
- **Strict objects**: unknown keys are rejected. A stray `salary:` in a draft cannot reach
  the prompt, and a test scans the schema so nobody adds such a field later.
- **Stable, prefixed IDs** (`exp-acme-2021`): the model will cite IDs and the server will
  keep only IDs that exist (issue #9). A prefix means an ID also tells you its kind.
- **All issues at once**, in file order: you fix a review in one pass, not one error per run.
- **Unknown file names are errors**: `experiance.yaml` would otherwise be ignored silently.
- **Types come from the schema** (`z.infer`), so the TypeScript type and the runtime check
  can never drift apart. In .NET terms: a DTO and its FluentValidation rules in one place,
  plus `ValidateOnStart()` for fail-fast.

## Interview questions

1. **Why validate data you control?** Because "control" means humans and scripts edit it.
   Validation turns silent data loss (which leads to hallucinated answers) into a red CI
   build. Validate at every boundary where data enters: files, requests, LLM output.
2. **What's the benefit of schema-inferred types over hand-written interfaces?** One
   source of truth: the compile-time type and the runtime check are the same object, so
   they can't disagree. Hand-written interfaces only describe data; they don't check it.
3. **Why do citations need stable IDs?** A citation is only verifiable if it points to
   something that exists and keeps meaning the same thing. Stable IDs let the server check
   every cited ID against the knowledge base and let the UI link to `/resume#id`.
