# 19. Privacy-preserving telemetry

## The idea in plain words

- **Telemetry**: data about how a product is used.
- **Data minimisation**: collect only what answers your question, and only for as long as needed.
- **Anonymous or pseudonymous?** Anonymous means nobody can find the person. Free text can never
  promise that, because people type names.

**Analogy:** a shop wants to know what customers miss. It could film everyone, or keep a notepad by
the till: "two people asked for oat milk". The notepad answers the question, and there is little to
steal.

```mermaid
flowchart LR
    Q[question] --> A[answer streams]
    A --> D[response finished]
    D --> M{"salary, ID or<br/>private life?"}
    M -->|yes| T[topic only]
    M -->|no| X["mask emails,<br/>numbers, names"]
    T --> R[(Redis list of the day<br/>expires by itself)]
    X --> R
    R --> P[pnpm questions]
```

## Why we did it this way

- **Start from the question you want to answer.** "What is missing in the knowledge base?" needs the
  text and the outcome. It does not need to know who asked.
- **Make leaks impossible, not forbidden.** The entry type has no field for an IP. The handler
  hands the question to the recorder, and only the recorder can write, after masking.
- **Let storage delete.** Each list carries its own expiry date. A cleanup job can fail silently.
- **Write after the response.** Next's `after` is like `Response.OnCompleted` in ASP.NET Core. A
  slow log must never slow down an answer.
- **The hour, not the second.** An exact time could be matched with another log that has the IP.
- **No admin page.** A command on one machine needs no login that someone could break.

The tests earned their keep: our first rule for names turned "I'm on X" into "I'm [name] X".

## Interview questions

1. **How do you improve an AI product from usage?** Log masked questions with their outcome, read
   the refusals, add the missing facts, and turn each gap into an eval case.
2. **Is the log anonymous?** Not for certain, since it is free text. So we mask, keep no link between
   questions, delete after 30 days and tell the visitor.
3. **Why not log the answers too?** They can repeat what the visitor typed, and double the data. We
   can ask the same question again whenever we need the answer.
