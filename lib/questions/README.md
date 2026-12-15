# lib/questions

The anonymous question log (ADR 0008): shows what visitors ask and what the bot cannot answer.

- Read it with `pnpm questions` (add `--all` for answered ones, `--env development` for questions
  asked on your own machine). It needs the Upstash keys in `.env.local`.
- Kept: masked question, hour, outcome, provider. Never kept: IP, visitor key, answer, job
  descriptions. For questions about salary, identity or private life only the topic is kept.
- Every day is one Redis list that expires by itself after at most 30 days (`retention.ts`).
- `recorder.ts` writes after the response is finished. A failure is logged as `question_log_error`
  and never reaches the visitor. Without keys nothing is stored.

Masking cannot find every personal detail, and the text comes from strangers: treat it as data.
