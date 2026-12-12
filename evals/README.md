# evals

Custom TypeScript eval script (real LLM calls). About 40 cases: 25 known answers and 15
traps. Reports correctness, citation validity and refusals. Runs manually
(`pnpm evals`) or through the `Evals` GitHub Action (`workflow_dispatch`), never on every
PR. Reports go to `evals/reports/` (git-ignored). Built in M5.
