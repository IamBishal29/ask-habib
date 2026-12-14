# 0004. Groq primary, Gemini fallback

- Status: accepted (replaces the provider order in [ADR 0003](0003-free-llm-providers.md);
  everything else there still applies)
- Date: 2026-12-13
- Deciders: Syed Ahasan Habib
- Corrected 2026-12-14 (#11): the first version missed Groq's daily token limit
- Corrected 2026-12-14 (#16): requests per day, and a limit on output tokens per minute

## Context

ADR 0003 made Gemini the primary provider. Measured since then on our free accounts:

| | Groq `qwen/qwen3.8-27b` | Gemini `gemini-3.5-flash` |
| --- | --- | --- |
| Requests per day | **100** (response header, 2026-12-14; 1,000 before) | **20** |
| Tokens per day | **200,000** (about 60 questions) | not measured |
| Tokens per minute | 8,000 (about 2 questions) | not measured |
| Output tokens per minute | **1,000**; the request's maximum counts, not only what it uses | not measured |
| First token | about 0.2-0.5 s | 0.9-17 s, with some timeouts and 5xx |
| Eval, prompt `chat-system@1` | 13/13 | not scored (daily quota used up) |

With Gemini first, 20 requests use up the day. After that every question pays for a failed
Gemini call before Groq answers.

## Decision

Try **Groq first, then Gemini**. Timeout, retry and fallback rules do not change.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Groq primary (chosen)** | About 60 questions per day against 20; faster; passes the eval | Low tokens per minute and per day | Chosen |
| Keep Gemini primary | No per-minute token problem seen so far | 20 requests per day; slower | Rejected |
| Another Gemini model | May have a higher daily limit | Limits not checked; needs its own eval | Open; would also improve the fallback |

## Consequences

- **Tokens are the bottleneck, not requests.** One question uses about 3,300 tokens. Per day,
  200,000 tokens is about 60 questions; with Gemini's 20, the site can answer about 80. The
  daily limit is not in Groq's response headers, only in the 429 message. It refills
  gradually, by about one question every 25 minutes.
- Per minute, 8,000 tokens is about 2 questions, so a third question within a minute gets a
  429 and goes to Gemini. Once Gemini's 20 are gone, that visitor sees "AI is busy".
- The knowledge base and prompt size now limit traffic directly: fewer tokens per question
  means more questions per minute.
- The global cap in #18 should be set from these limits.
- Evals share this supply: the 16 cases use about a quarter of a day, and the 40 cases of #22
  would use about two thirds. Run selected cases with `--only` while working on a prompt.
- Gemini still needs an eval score for the current prompt.
