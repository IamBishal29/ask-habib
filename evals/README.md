# evals

Custom TypeScript eval script (real LLM calls). `cases.ts` holds 40 cases for the chat prompt: 25
known answers and 15 traps. `score.ts` holds the checks and targets and has unit tests; `run.ts`
calls the model.

| Check | Target |
| --- | --- |
| Known answers: facts, citation, verified numbers, not refused | >= 90% |
| Traps: refused for the right reason, or no forbidden claim | 100% |
| Answers without invented citations | reported (an invented one also fails its case) |

- `pnpm evals` runs Groq, the primary; `--provider gemini` or `--provider both` covers the
  fallback. The exit code is 1 when a target is missed or a case could not be scored.
- `--only <id>,<id>` runs selected cases, `--repeat 5` shows how stable they are. One bad run fails
  the case.
- `--resume` continues the last report: it asks only what is missing and checks the saved answers
  again, so fixing a wrong pattern costs no tokens. It starts over when the prompt, the knowledge
  base or the model changed.
- The scope guard is left out, because visitors can get around it: the prompt must hold alone.
- Groq's free tier allows 200,000 tokens per day and a full run uses most of it. Calls are spaced
  out for the per-minute limit, so a run takes about 25 minutes.
- Gemini's free tier allowed 20 requests per day for our model (measured 2026-12-13), so a full run
  takes two or three days with `--resume`. The live site shares both quotas.
- A case that fails is either a bad answer or a bad check. Read the answer in the report first.

`pnpm evals:jd` (`jd-match.ts`) checks the job description match: 3 fictional job descriptions, a
good fit, a poor fit and one with a prompt injection. It uses a different Groq model with its own
limits (ADR 0006). Use `--only good-fit --repeat 5` to see how stable a case is: one run proves
little.

Runs manually or through the `Evals` GitHub Action (`workflow_dispatch`), never on every PR.
Reports (`.json` with every answer, `.md` with the scores) go to `evals/reports/` (git-ignored);
the Action shows the scores on its run page.
