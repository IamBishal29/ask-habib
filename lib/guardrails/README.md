# lib/guardrails

- `citations.ts`: checks inline `[section-id]` markers while the answer streams.
- `numbers.ts`: checks numbers, dates and percentages, with their units, after the answer.
- `refusal.ts`: the two refusal sentences, used by the prompt and recognised by the server.

- `scope.ts`: declines a message before the model is called, if every part of it is clearly out of
  scope. English only; the prompt handles the rest.
- `injection.ts`: marks visitor text as data (`asData`) and names known attack patterns.
- `log.ts`: log events `scope_declined` and `injection_flagged`, without the visitor's text.
