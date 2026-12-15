# lib/jd-match

`POST /api/jd-match` compares a job description with the knowledge base.

Request: `{ "jobDescription": "..." }`, 50 to 6,000 characters.

Response: `JdMatchResult` (`types.ts`, safe to import in the browser):

- `matches`: requirement plus evidence, as exact quotes with their section IDs
- `notEvidenced`: the model claimed a match, but the server could not find its evidence
- `gaps`: not in the knowledge base
- `citations`: the sections used, with titles

Errors are the same JSON as `/api/chat`: 400 `invalid_request`, 429
`rate_limited`, 503 `ai_busy`, 500 `internal_error`. The job description is never logged.

`client.ts` is the browser side: length check, request and safe error texts.

`verify.ts` holds the rules and has no I/O. Known limit: it proves that a quote exists, not that
it fits the requirement. `pnpm evals:jd` measures that.
