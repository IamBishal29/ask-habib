# 05. Adapters, retries, fallbacks, and why streaming complicates them

## The idea in plain words

- **Adapter**: one `LlmProvider` shape (name, model ID, model, options) for every vendor.
  The rest of the app never knows whether Gemini or Groq answered. In .NET terms: an
  `ILlmClient` with a `GeminiClient` and a `GroqClient`.
- **Retry**: try the *same* provider again. Worth it for a 5xx or network blip, which
  often passes.
- **Fallback**: try a *different* provider. Right for a 429 (quota gone, so retrying just
  wastes time), a timeout, or anything else.
- **Timeout**: a provider that hangs is worse than one that errors. Abort after 15 s
  without a first token.

**Analogy:** calling a taxi. Line busy (429)? Call the other company, don't redial. Call
dropped (5xx)? Redial once. Once you're in the car (first token), you can't switch
companies mid-ride.

```mermaid
flowchart LR
    R[request] --> G{Gemini}
    G -->|first token| C[committed: stream to user]
    G -->|5xx / network| G2{retry Gemini once}
    G2 -->|first token| C
    G2 -->|fails| Q
    G -->|429 / timeout / other| Q{Groq}
    Q -->|first token| C
    Q -->|fails| B[AllProvidersFailed: AI busy]
```

## Why we did it this way

- **Fallback only before the first token.** The attempt "succeeds" when the first chunk
  arrives (we peek it). After that, switching would give the user two half-answers, so
  a later error ends the stream instead.
- **One generic policy** (`withFallback`) for any call: streaming chat now, structured
  JD match later.
- **SDK retries off** (`maxRetries: 0`) so there's one place that decides, and the policy
  isn't hidden inside the library.
- **Logs can't hold personal data**: the log event *type* has no field for content. We
  also silenced the SDK's default `onError`, which prints request bodies containing the
  user's question. A test fails if anything reaches `console.error`.
- **Measure, don't assume.** Real calls showed (1) Groq had retired Llama 3.3; (2) every
  Groq free model allows 8,000 tokens/minute, so ADR 0002's budget dropped to 5,000; (3)
  Gemini 3.5's default thinking spent 286 of 300 output tokens on reasoning, so we set
  thinking to minimal; (4) Gemini's free-tier first token varies from 0.9 s to 17 s, which
  is exactly what the timeout plus fallback is for.

## Interview questions

1. **When do you retry and when do you fail over?** Retry transient errors (5xx,
   network) a bounded number of times; fail over on quota (429), timeouts and persistent
   errors. Never retry a 429 in a tight loop: it burns quota and can lengthen the ban.
2. **How do you add fallback to a streaming LLM response?** Only before the first token:
   wait for the first chunk inside the retry/fallback logic, then commit. Mid-stream
   errors are surfaced, not hidden by a second answer.
3. **What did testing against the real API find that unit tests couldn't?** Retired model
   names, real rate limits, reasoning tokens eating the output budget, latency spread,
   and a library default that logged request bodies. Unit tests prove logic; smoke tests
   and evals prove the integration.
