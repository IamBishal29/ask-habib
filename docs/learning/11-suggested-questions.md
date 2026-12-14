# 11. Suggested questions and the first screen

## The idea in plain words

- **Blank-page problem**: an empty chat box asks the visitor to do the hard part, which is
  thinking of a question. Many leave instead.
- **Suggested questions** show what the bot is for, need one click, and lead to answers that
  show Habib's strengths.
- **Graceful degradation**: the important things (contact, CV) keep working when the clever
  part (the LLM) does not.

**Analogy:** a restaurant menu. It helps people order, and it should list only dishes the
kitchen can cook tonight.

```mermaid
flowchart LR
    E[evals/cases.ts<br/>known answers] -->|unit test: must match| S[suggestions.ts]
    S --> W[welcome screen] -->|click = same path as typing| A["/api/chat"]
    K[(knowledge base)] -->|read at build time| H[header: Contact, CV]
```

## Why we did it this way

- **Every suggestion is an eval case.** A unit test fails if a suggested question is not a
  "known answer" case, word for word. So we cannot promote a question we never measured.
- **The click uses the same path as typing.** No canned answers: the visitor sees the real
  product, with the same checks.
- **Contact details come from the build, not the model.** The page reads the knowledge base
  once while building and becomes static HTML. In .NET terms: data loaded at publish time, not
  a database call per request. It works when both LLM providers are down.
- **One allow-list for contact fields.** `publicContact()` names each field, and both the
  header and the refusal card use it. A new field in the YAML file stays private until someone
  adds it on purpose.
- **Focus needs a new home.** The clicked button disappears, so keyboard focus moves to the
  conversation. Not to the input, because that would open the phone keyboard over the answer.

The cost: four suggestions are four places where a weak answer hurts most, because many
visitors will click them. Look at their evals first after any prompt or model change.

## Interview questions

1. **Why suggested questions?** They remove the blank page, steer visitors to questions the
   bot can answer, and show the strengths. They are also the most used inputs, so they get eval
   coverage first.
2. **What still works when your AI provider is down?** The page, contact details and CV, since
   they are static. Only the chat shows an error with a retry.
3. **How do you stop private data from reaching the page?** With an allow-list at the boundary:
   each public field is named in code, and a test proves that an extra field is dropped.
