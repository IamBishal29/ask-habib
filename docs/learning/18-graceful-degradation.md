# 18. Graceful degradation

## The idea in plain words

- **Graceful degradation**: when a part fails, the rest keeps working and says so.
- **Typed error**: an error with a fixed code for programs (`ai_busy`) next to a text for people.
- **Dead end**: an error page that offers nothing to do next. That is what we avoid.

**Analogy:** the card terminals in a supermarket fail. A bad shop closes. A good one puts up a sign:
"Cards are down, cash works, the ATM is next door."

```mermaid
flowchart LR
    G[Groq fails] --> M[Gemini fails]
    M --> E["503 ai_busy"]
    E --> C[error card]
    C --> T["try again<br/>(only if it can help)"]
    C --> R[resume page]
    C --> K[CV and contact]
```

## Why we did it this way

- **A recruiter may visit once.** "Try later" alone loses that visit. The resume, the CV and the
  contact details need no AI, so they are the plan B.
- **Plan B must not depend on what failed.** The contact details are part of the static page, so
  the card needs no further request.
- **The code decides, not the text.** In .NET terms: `ProblemDetails.Type`, not parsing
  `Exception.Message`. We can reword the message without breaking the UI.
- **Retry only where it can help.** After a timeout, yes. After the daily limit, no: the button
  would only disappoint.
- **Say little to visitors, much to the log.** Visitors do not see which provider failed. The log
  has every attempt.
- **A setup mistake must not look like traffic.** Without any API key the visitor also sees "busy",
  but the log says `no_llm_provider_configured`.

## Interview questions

1. **What happens when your LLM provider is down?** A second provider takes over. If both fail, the
   visitor gets a clear message and the static resume, CV and contact details.
2. **Why 503 for one case and 429 for the other?** 429 means "you, or all visitors together, sent
   too much". 503 means "we cannot answer now". The first must not be repeated soon.
3. **How do you test an outage?** With fake providers that always fail, through the real route. We
   also ran the production build without API keys and looked at the result.
