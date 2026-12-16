# lib/llm

One `LlmProvider` interface over the Vercel AI SDK: Groq primary, Gemini fallback,
timeout, one retry on 5xx, usage logging (no personal data). See ADRs 0003 and 0004. Built in M2.

- `streamCompletion` for chat answers, with `createProviders`.
- `completeObject` for JSON that fits a Zod schema, with `createJsonProviders` (ADR 0006). Broken
  JSON is retried once on the same provider, then falls back.
- `GROQ_TEST_URL` points Groq calls at the fake server of the end-to-end tests
  (`e2e/support/fake-groq.ts`). Anything but localhost is an error. Never set it on Vercel.
