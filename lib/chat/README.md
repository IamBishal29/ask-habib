# lib/chat

The `/api/chat` endpoint: request schema and history trimming (`request.ts`), the types shared
with the UI (`events.ts`) and the handler (`handler.ts`).

Request: `{ "messages": [{ "role": "user" | "assistant", "content": "..." }] }`, ending with a
user message.

Response: an AI SDK UI message stream (server-sent events). Text arrives as `text-delta`, with
valid `[section-id]` markers left in place. One `data-result` event follows, with the citations,
check results and an optional `caveat` to show next to the answer. If the answer is a refusal,
`refusal` holds the reason, the contact details and the CV link.

If the number check fails, a `data-revision` event withdraws the text so far and a second text
part follows. Clients must show only the text after the last `data-revision`.
 A failure after the first token arrives as an `error` event. Failures before
it are JSON: 400 `invalid_request`, 503 `ai_busy`, 500 `internal_error`.
