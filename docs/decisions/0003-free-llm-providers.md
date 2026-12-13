# 0003. Free LLM providers: Gemini primary, Groq fallback

- Status: accepted; provider order superseded by [ADR 0004](0004-groq-primary.md)
- Date: 2026-12-12
- Deciders: Syed Ahasan Habib

## Context

The app must cost nothing to run and must never be able to bill. Free tiers have rate
limits (requests per minute and per day, tokens per minute) and occasional outages, so
one provider alone will sometimes fail. Recruiters may visit only once, so "try again
later" costs us that visit.

## Decision

- **Primary: Google Gemini Flash** (free tier via Google AI Studio), default
  `gemini-3.5-flash`. Large context window, good instruction following. The model name
  comes from the environment (`GEMINI_MODEL`), so moving to a newer Flash model needs no
  code change. **Thinking is set to `minimal`**: measured in #7, default thinking used 286
  of 300 output tokens on reasoning (answers cut off) and delayed the first token.
- **Fallback: Groq** (free plan), default `qwen/qwen3.8-27b` (`GROQ_MODEL`). Very fast
  (first token about 0.2 s) and a separate quota. Chosen in #7: Groq had retired Llama 3.3;
  the gpt-oss models are reasoning models whose hidden reasoning tokens eat the answer budget.
  Free limits measured: 8,000 tokens/minute, 1,000 requests/day.
- **No billing accounts** on either project. With no billing account, the free tier
  cannot be charged: hitting the limit returns 429, not an invoice.
- Both behind one `LlmProvider` interface in `lib/llm`, built on the Vercel AI SDK
  (`@ai-sdk/google`, `@ai-sdk/groq`).

### Call policy

| Setting | Value |
| --- | --- |
| Temperature | 0.2 |
| Max output tokens | 600 chat / 900 JD match |
| Timeout | 15 s to first token (Gemini free tier measured 0.9-17 s, so this triggers sometimes) |
| Retry | 1 retry on 5xx or network error, same provider; SDK retries off (`maxRetries: 0`) |
| Fallback | Gemini 429, 5xx after the retry, timeout or any other error -> Groq; only before the first token |
| Both fail | Friendly "AI is busy" message with a `/resume` link |
| Logging | provider, model, input/output tokens, latency, outcome; never message content or IP |

```mermaid
flowchart LR
    REQ[request] --> G{Gemini}
    G -->|ok| OUT[stream answer]
    G -->|5xx| G2{retry once}
    G2 -->|ok| OUT
    G2 -->|fail| Q
    G -->|429 / timeout| Q{Groq}
    Q -->|ok| OUT
    Q -->|fail| BUSY[AI busy + /resume link]
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Gemini + Groq (chosen)** | Both free without a card; independent quotas; AI SDK support | Free-tier limits change without notice; Gemini free-tier data may be used to improve Google products (fine: only public CV data is sent) | Chosen |
| OpenAI / Anthropic APIs | Top quality | Paid only (need a card) | Rejected: free-tier rule |
| OpenRouter free models | Many models | Free models change often; low daily caps | Kept as a possible third provider |
| Self-hosted model (Ollama) | No limits | Needs an always-on machine; Vercel cannot host it | Rejected |
| Single provider | Simpler | One 429 takes the site down | Rejected |

## Consequences

- Answers may differ a little between providers; evals run against both.
- The knowledge-base token budget is set by the smaller provider (see ADR 0002).
- Keys live only in Vercel environment variables and GitHub Actions secrets.
- If a free tier is withdrawn, swap the provider behind the interface and record a new ADR.
