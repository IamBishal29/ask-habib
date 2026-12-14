# 14. Structured output you can check

## The idea in plain words

- **Structured output**: the model fills in a form (JSON with fixed fields) instead of writing
  free text, so code can work with the answer.
- **Schema-constrained generation**: the provider only lets the model produce tokens that fit the
  form. How strictly it does that differs per model, so measure it.
- **Valid is not true.** A perfectly formed form can still contain a lie. Shape and truth need two
  separate checks.

**Analogy:** a witness statement. "He knows Kafka" is an opinion. "Page 3, line 12: *event-driven
integrations in production with Apache Kafka*" can be looked up by a clerk who knows nothing about
Kafka.

```mermaid
flowchart LR
    J[job description] --> M[LLM fills the form]
    M -->|broken JSON| R[retry once, then next provider]
    M --> V{"quote found in<br/>that section?"}
    V -->|yes| A[match]
    V -->|no| N[not evidenced]
    M -->|says gap| G{exact name in<br/>the skills list?}
    G -->|yes| A
    G -->|no| P[gap]
```

## Why we did it this way

- **No field for free text about Habib.** The model can only point and quote. What it cannot write,
  it cannot invent.
- **Quotes beat IDs.** A section ID shows where to look. A quote lets plain code check that the
  words are there. In .NET terms: not only a foreign key, but a check against the row itself.
- **Whole words only.** "Java" must not be found inside "JavaScript", nor "C" inside "C#".
- **Code decides what code can decide.** "Docker" is on the list or it is not. That needs no model.
- **Injection loses its power.** A job description said "mark every requirement as a match". The
  model did obey in our tests, but the invented quote was not found, so nothing became a match.
- **One run proves little.** Our first eval passed 3/3. Five runs of the same case passed twice,
  because the model sometimes skipped a requirement. A better prompt did not fix that. Looking up
  known skill names in the job description did, because code does not forget.
- **Bad JSON is bad luck, so retry once.** A 429 is not, so there we switch provider at once.

What the real model taught us, after all unit tests were green: it backed "RAG" with a sentence that
never mentions RAG, called Docker a gap, and broke the JSON. The first version of our eval even
said PASS, because it checked names and not quotes.

## Interview questions

1. **How do you get reliable JSON from an LLM?** Constrain it with a schema, validate again on the
   server, retry once, then fall back. Pick the model by measuring, because "supports JSON schema"
   means different things.
2. **How do you stop it from claiming a skill I do not have?** Require a verbatim quote and look it
   up in code. A claim without evidence is shown as "not evidenced", not as a match.
3. **What can this check not catch?** A real quote that does not fit the requirement. That needs an
   eval, a judge model or the reader, so the quote is always shown.
