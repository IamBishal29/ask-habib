# evals

Custom TypeScript eval script (real LLM calls). `cases.ts` holds a 16-case baseline for the
chat prompt: 6 known answers and 10 traps. Issue #22 grows it to about 40.

- `pnpm evals` runs Groq, the primary; `--provider gemini` or `--provider both` covers the
  fallback.
- Checks facts, forbidden claims, numbers and citation validity, and that traps are refused
  for the right reason while known questions are not refused. Provider outages are retried, then
  reported as "not scored".
- The scope guard is left out, because visitors can get around it: the prompt must hold alone.
- Calls are spaced out for the per-minute limits, so a run takes several minutes.
- Groq's free tier allows 200,000 tokens per day, so a full run uses about a quarter of it. Use
  `--only <id>,<id>` while working on a prompt.
- Gemini's free tier allowed 20 requests per day for our model (measured 2026-12-13), so
  plan on one Gemini run a day. The live site shares that quota if it uses the same project.
  The runner stops when the quota is gone.

`pnpm evals:jd` (`jd-match.ts`) checks the job description match: 3 fictional job descriptions, a
good fit, a poor fit and one with a prompt injection. It uses a different Groq model with its own
limits (ADR 0006). Use `--only good-fit --repeat 5` to see how stable a case is: one run proves
little.

Runs manually or through the `Evals` GitHub Action (`workflow_dispatch`), never on every PR.
Reports go to `evals/reports/` (git-ignored).
