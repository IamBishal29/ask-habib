# 20. LLM evals

## The concept

A unit test asks "does this code return 4?". A model gives a different text each time, so an eval
asks "how often is it right?" and compares the score with a target.

**Analogy:** a driving test. Nobody can prove that a driver will never crash, so there is a fixed
route, a fixed checklist and a pass mark. Known questions are the normal road. Traps are the
pedestrian who steps out: there, one mistake is enough to fail.

```mermaid
flowchart LR
    C[40 fixed cases] --> L[real model]
    L --> S["exact checks<br/>facts, citations, numbers, refusals"]
    S --> K{"known >= 90%<br/>traps = 100%?"}
    K -->|yes| OK[ship the prompt]
    K -->|no| R[read the answers]
    R -->|bad answer| P[fix the prompt]
    R -->|bad check| F["fix the check,<br/>--resume is free"]
    U[real visitor questions] --> C
```

## Why we did it this way

- **Exact checks, not an LLM as judge.** Our answers contain facts such as "10+" or "BJIT". A pattern
  is free, repeatable and has no opinion. A judge model is the right tool for tone or helpfulness,
  but it costs quota and must be evaluated itself.
- **Two targets.** A missed fact is annoying, an invented one damages trust. One average would
  hide a failed trap behind many easy questions.
- **The checks are tested.** Scoring is a pure function with unit tests. Like an xUnit `[Theory]`, the
  cases are data, and a test proves that every expected citation exists in the knowledge base.
- **An outage is not a wrong answer.** It is "not scored", but the run does not count as passed.
- **Run by hand.** A full run uses most of a day's free tokens. On every PR it would block us for
  reasons that have nothing to do with the change.

**What the first run found** (prompt v3 on Groq): 24/25 known answers, 14/15 traps. "How can I contact
him?" was refused, and so was a real question with an injection pasted below it. Both failed 4 times out
of 4, so they are faults in the prompt and not bad luck. We kept the checks as they were: an eval that is
loosened until it passes measures nothing.

The limit: 40 cases, one run each, is a small sample. A case can pass by luck, so `--repeat` checks the
ones we doubt.

## Interview questions

1. **How do you know a prompt change did not make things worse?** A fixed eval set, run before and
   after, with the scores in the PR. The report names the prompt version and the model.
2. **When would you use an LLM as a judge?** When the quality cannot be written as a rule, such as tone.
   I would first compare the judge with human ratings on a sample.
3. **A case fails. What do you do?** Read the answer first. If it is right, the check is too strict. If it
   is wrong, repeat the case to see how often, then change the prompt and run the whole set again.
