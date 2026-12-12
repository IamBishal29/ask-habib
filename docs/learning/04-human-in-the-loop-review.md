# 04. Human in the loop: turning AI drafts into trusted data

## The idea in plain words

An LLM produced the first draft of the knowledge base from six CVs. It was good, but
"good" is not "trusted". **Human-in-the-loop** means an accountable person reviews AI
output before it becomes the source of truth. Here that output decides every answer the
bot gives, so it gets a proper review.

**Analogy:** a translator's draft goes back to the author before printing. The translator
is fast and usually right, but only the author knows that "led a team" happened at BJIT
and not at Genweb2, or which side projects were personal.

```mermaid
flowchart LR
    I[pnpm ingest] --> D[*.draft.yaml<br/>git-ignored]
    D --> C[Claude flags: duplicates,<br/>long IDs, missing context,<br/>fluff, privacy]
    C --> S{Syed answers<br/>facts only he knows}
    S --> F[*.yaml reviewed]
    F --> T[Zod schema + 8k budget test<br/>+ privacy grep]
    T --> PR[PR: Syed merges]
```

## What the review changed, and why

- **Missing facts the model couldn't know**: which employer each project was built at.
  We added an optional `context` field instead of letting the model guess.
- **Positioning is the owner's call**: the headline ("AI Engineer and Principal Software
  Engineer") and display name ("Habib") came from Syed, not the model.
- **Token hygiene**: shorter IDs (`cert-soft-skills`) and no duplicate entries. The
  result: 31 sections in about 2,400 tokens, 30% of the budget.
- **Verified, not trusted**: regrouping the skills was checked with a set comparison
  (same items, none added or lost). Formatting was checked by rendering the prompt
  context before and after (byte-identical).
- **Privacy at the publishing gate**: privacy grep over committed files, PDF metadata
  check, and a scan for third-party contacts (referees) before putting the CV in `public/`.

## Interview questions

1. **When do you need a human in the loop for LLM output?** When the output becomes a
   source of truth, has legal or reputational impact, or contains facts only a person can
   verify. Make the review cheap: show diffs, flag specific doubts, ask closed questions.
2. **How do you verify a transformation didn't change facts?** Compare invariants: set
   equality for regrouped lists, byte-identical rendering after formatting, and schema
   plus budget tests in CI.
3. **What do you check before publishing a document like a CV?** Visible content
   (sensitive data, third-party personal data), hidden metadata (author, paths, edit
   history), and that it matches the policy on what may be shown.
