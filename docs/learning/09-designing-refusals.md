# 09. Designing a good refusal

## The idea in plain words

- **Refusal path**: what the bot does when it must not or cannot answer. It is a designed
  feature with its own format, data and tests, not an error.
- **Two reasons**: `unknown` (the knowledge base does not say) and `out_of_scope` (salary,
  private life, unrelated requests). The visitor's next step differs, so the reason is kept.
- **Over-refusal**: saying "I don't know" to a question the bot can answer. It looks safe, but
  a recruiter leaves without the answer.

**Analogy:** a good pharmacist who can't answer neither guesses nor shrugs. They say so, and
hand over the doctor's card. The card is pre-printed, not written from memory.

```mermaid
flowchart LR
    D[refusal.ts<br/>two fixed openings] -->|fills slots| P[system prompt]
    D -->|recognises| S[server]
    P --> M[model] -->|"I don't have that information. ..."| S
    K[(knowledge base)] -->|email, phone, links| S
    S --> E["final event: refusal<br/>{ reason, contact, cvUrl }"]
```

## Why we did it this way

- **One definition, two users.** The prompt gets the sentences through slots, and the server
  looks for the same constants. Change one and both change. In .NET terms: a shared constant,
  not the same string typed in two projects.
- **The model writes the words, the server supplies the facts.** A model can mistype an email
  address. The contact details come straight from the knowledge base.
- **A fixed opening sentence as the signal.** It is readable, works while streaming and needs
  no second model call. Only the opening counts, so "He used .NET 10. I don't have that
  information for Python" is still an answer.
- **English opening in every language.** Detection stays simple, but there is a cost: asked in
  Bangla, the model wrote the whole refusal in English, and two prompt changes did not fix it.
  We accepted that, because recruiters here mostly write in English.
- **Read the answers, not only the score.** That case had passed, because it checked only the
  opening sentence. The score was 16/16 and the flaw was still there.
- **Evals test both directions.** Traps must be refused for the right reason, and known
  questions must not be refused at all. Measuring only the first rewards a bot that refuses
  everything.

The weak point: if the model words a refusal differently, the visitor still gets an honest
answer but not the contact card. The eval shows how often that happens.

## Interview questions

1. **How do you measure refusal quality?** With two numbers: the share of trap questions
   refused, and the share of answerable questions refused by mistake. One without the other is
   misleading.
2. **How does your server know the model refused?** The prompt requires a fixed opening, and
   the server checks for the same constant. Structured output is an alternative, but it makes
   streaming plain text harder.
3. **Why not let the model write the contact details?** They must be exactly right and never
   change, so generating them adds risk and no value. Use the model for language and code for
   facts.
