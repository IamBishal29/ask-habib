# evals

Custom TypeScript eval script (real LLM calls). `cases.ts` holds a 13-case baseline for the
chat prompt: 6 known answers and 7 traps. Issue #22 grows it to about 40.

- `pnpm evals` runs Groq, the primary; `--provider gemini` or `--provider both` covers the
  fallback.
- Checks facts, forbidden claims and citation validity. Provider outages are retried, then
  reported as "not scored".
- Calls are spaced out for the per-minute limits, so a run takes several minutes.
- Gemini's free tier allowed 20 requests per day for our model (measured 2026-12-13), so
  plan on one Gemini run a day. The live site shares that quota if it uses the same project.
  The runner stops when the quota is gone.

Runs manually or through the `Evals` GitHub Action (`workflow_dispatch`), never on every PR.
Reports go to `evals/reports/` (git-ignored).
