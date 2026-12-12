# 00. How we work: issues, branches, PRs, CI, ADRs, previews

## The idea in plain words

Think of a restaurant kitchen. The **order tickets** are GitHub Issues: one dish each. A
cook takes one ticket and works at **their own station** (a branch), so nobody spills
into the shared pot (`main`). Before a plate leaves, the **head chef tastes it** (CI runs
lint, typecheck, tests, build) and the **owner signs off** (you review and merge the PR).
The **recipe book notes** why we use butter, not oil (ADRs). And Vercel gives every plate a
**tasting spoon** before it goes out: a preview URL for each PR.

```mermaid
flowchart LR
    I[Issue #n] --> B[branch<br/>feat/n-short-name]
    B --> C[small Conventional Commits]
    C --> P[Pull request<br/>Closes #n]
    P --> CI[CI: lint, typecheck,<br/>test, build]
    P --> V[Vercel preview URL]
    CI --> R{Syed reviews}
    V --> R
    R -->|merge| M[main]
    M --> PROD[Vercel production deploy]
```

## Our rules

- **One issue at a time**, grouped into milestones M1-M5 from the PRD.
- **Branch names**: `feat/<issue#>-short-name`, `fix/...`, `chore/...`, `docs/...`.
  Never commit to `main`; never force-push.
- **Commits**: Conventional Commits with a scope, e.g. `feat(guardrails): add number check`.
  The type (`feat`, `fix`, `test`, `docs`, `chore`) says what kind of change it is.
- **PRs**: ~100-250 changed lines, "Closes #n" (GitHub closes the issue on merge),
  how to test, screenshots for UI. Syed merges.
- **CI** (`.github/workflows/ci.yml`) runs on every PR and push to `main`. A red check
  means don't merge. Evals use real LLM calls, so they run only on demand
  (`evals.yml`, `workflow_dispatch`).
- **ADRs** (`docs/decisions/NNNN-title.md`): context, decision, alternatives,
  consequences. Written when a choice would be expensive to reverse.
- **Vercel previews**: once the repo is imported in Vercel, each PR gets its own URL
  with the same env vars; `main` deploys to production.

## .NET comparison

CI is like an Azure DevOps build pipeline gating a PR; a Vercel preview is like a
deployment slot per PR; ADRs are the design doc your architect asks for, but short and
kept in the repo next to the code.

## Interview questions

1. **Why small PRs?** Reviewers find more bugs in 200 lines than in 2,000; small PRs are
   easier to revert, and the history tells a story.
2. **What does CI protect against that local testing doesn't?** "Works on my machine":
   CI installs from the lockfile (`--frozen-lockfile`) on a clean runner, so missing
   dependencies, untracked files and environment drift show up before merge.
3. **When do you write an ADR?** When a decision is architectural or costly to reverse
   (framework, data store, provider, RAG vs. full context). It records *why*, so
   future you or a new teammate doesn't re-argue it or undo it by accident.
