# lib/llm

One `LlmProvider` interface over the Vercel AI SDK: Groq primary, Gemini fallback,
timeout, one retry on 5xx, usage logging (no personal data). See ADRs 0003 and 0004. Built in M2.
