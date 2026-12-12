# lib/llm

One `LlmProvider` interface over the Vercel AI SDK: Gemini primary, Groq fallback,
timeout, one retry on 5xx, usage logging (no personal data). See ADR 0003. Built in M2.
