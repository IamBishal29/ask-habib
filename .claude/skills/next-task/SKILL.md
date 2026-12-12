---
name: next-task
description: Pick up the next AskHabib backlog issue and take it through plan, build, test, pull request and a learning note.
---

1. Read PROGRESS.md.
   - A branch is in progress: switch to it and resume from "Next step".
   - Otherwise: `git switch main && git pull`, then pick the lowest-numbered open issue
     in the current milestone. Tell me in one line which issue and why.
2. Explain the concept first, as if to a student, with a real-world analogy and a tiny
   diagram. Then plan in under 10 lines: files to touch, approach, and the failure mode
   it protects against (hallucination, prompt injection, quota exhaustion, abuse...).
   If there is a real decision (see CLAUDE.md "When to ask me"), ask with
   AskUserQuestion.
3. Create the branch, implement in small commits, add or update tests (fake LLM
   provider; no real LLM calls in tests).
4. Run until all pass: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
5. While implementing, explain each meaningful step in chat in 2-4 lines (the why, not
   the syntax).
6. If a prompt changed, run the evals and put the scores in the PR.
7. Write `docs/learning/NN-topic.md` and commit it on the same branch.
8. Push and open the PR (Closes #n, summary, screenshots for UI, how to test). Vercel
   posts a preview link on the PR once the project is connected.
9. Update PROGRESS.md, commit, push.
10. Finish with: the PR link, a 5-line concept summary, the interview questions this
    issue prepares me for, and what to check in "Files changed" before merging.
