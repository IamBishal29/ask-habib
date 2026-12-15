# lib/chat

Server: request schema and history trimming (`request.ts`) and the `/api/chat` handler
(`handler.ts`). Browser: request mapping and error text (`client.ts`), and what to show for an
answer (`view.ts`). Both use `events.ts` (types) and `limits.ts`.
`suggestions.ts` holds the starter questions and `contact.ts` the public contact fields. Browser code may import only
types from the server files, so that prompts, file access and provider code stay out
of the bundle.

Request: `{ "messages": [{ "role": "user" | "assistant", "content": "..." }] }`, ending with a
user message.

Response: an AI SDK UI message stream (server-sent events). Text arrives as `text-delta`, with
valid `[section-id]` markers left in place. One `data-result` event follows, with the citations,
check results and an optional `caveat` to show next to the answer. If the answer is a refusal,
`refusal` holds the reason, the contact details and the CV link.

If the number check fails, a `data-revision` event withdraws the text so far and a second text
part follows. Clients must show only the text after the last `data-revision`.
 A failure after the first token arrives as an `error` event. Failures before
it are JSON: 400 `invalid_request`, 429 `rate_limited` (with `Retry-After`), 503 `ai_busy`, 500 `internal_error`.
