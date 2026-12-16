# 21. End-to-end tests with a fake LLM

## The concept

Unit tests check the parts. An end-to-end test checks that the parts are connected: browser, route,
guardrails, provider. A real model would make that test slow, costly and different every time, so we
replace only the model.

**Analogy:** a flight simulator. The cockpit, the controls and the pilot are real. Only the sky is fake,
and it can produce the same storm every time.

```mermaid
flowchart LR
    T[Playwright] --> UI[real page] --> R[real /api/chat]
    R --> G[real guardrails] --> S[real Groq SDK]
    S -->|GROQ_TEST_URL| F[fake Groq on localhost]
    S -.->|never in tests| X[real Groq]
    T -->|release second half| F
```

## Why we did it this way

- **Fake at the network, not inside the app.** In .NET this is WireMock.Net next to
  `WebApplicationFactory`. The production code has no fake answers in it, and the SDK's own stream
  parsing is tested too.
- **The test URL must be localhost.** Otherwise one wrong setting could send our API key and the
  visitors' questions to another server.
- **A gate, not a timer.** The fake sends half an answer and waits for the test. Text on the screen at that
  moment proves streaming. A `sleep` would be slow on a fast machine and flaky on a slow one.
- **Tests cannot spend real quota.** They use their own port and blank out the Gemini and Upstash
  keys. The fake accepts only a fake key.

**Break it on purpose.** With the citation filter switched off, our first version still passed: the page
hides unknown sources as well. That second layer is good for visitors, but the test proved less than it
said. Now it also reads what the server sent, and fails when the filter is off.

The test shows a limit too: an invented source is removed, but the sentence in front of it stays. Only
the prompt and the evals protect against that.

## Interview questions

1. **How do you test a non-deterministic system end to end?** Replace the model at the boundary with a
   scripted fake and test everything around it. Evals measure the real model separately.
2. **Why not mock `/api/chat` in the browser?** We do, for pure UI states. But then the route never runs, so
   a broken connection between the two goes unnoticed.
3. **How do you know that a test is worth keeping?** Break the code it protects. If it stays green, it
   tests something else.
