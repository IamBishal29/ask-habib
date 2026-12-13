# 0004. Groq primary, Gemini fallback

- Status: accepted (replaces the provider order in [ADR 0003](0003-free-llm-providers.md);
  everything else there still applies)
- Date: 2026-12-13
- Deciders: Syed Ahasan Habib

## Context

ADR 0003 made Gemini the primary provider. Measured since then on our free accounts:

| | Groq `qwen/qwen3.8-27b` | Gemini `gemini-3.5-flash` |
| --- | --- | --- |
| Requests per day | 1,000 | **20** |
| Tokens per minute | 8,000 (about 2 questions) | not measured |
| First token | about 0.2-0.5 s | 0.9-17 s, with some timeouts and 5xx |
| Eval, prompt `chat-system@1` | 13/13 | not scored (daily quota used up) |

With Gemini first, 20 requests use up the day. After that every question pays for a failed
Gemini call before Groq answers.

## Decision

Try **Groq first, then Gemini**. Timeout, retry and fallback rules do not change.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Groq primary (chosen)** | 50 times the daily requests; faster; passes the eval | Low tokens per minute | Chosen |
| Keep Gemini primary | No per-minute token problem seen so far | 20 requests per day; slower | Rejected |
| Another Gemini model | May have a higher daily limit | Limits not checked; needs its own eval | Open; would also improve the fallback |

## Consequences

- **The bottleneck is now per minute, not per day.** One question uses about 3,200 of 8,000
  tokens, so a third question within a minute gets a 429 and goes to Gemini. Once Gemini's
  20 are gone, that visitor sees "AI is busy".
- The knowledge base and prompt size now limit traffic directly: fewer tokens per question
  means more questions per minute.
- The global cap in #18 should be set from these limits.
- Gemini still needs an eval score for the current prompt.
