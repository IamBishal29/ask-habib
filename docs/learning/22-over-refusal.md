# 22. Over-refusal and eval-driven prompt fixes

## The concept

A guardrail can fail in two directions. **Under-refusal**: the bot invents facts or obeys an injection.
**Over-refusal**: the bot refuses a valid question. The first is a safety bug, the second a product bug,
and a fix for one can cause the other. So you change one rule at a time and run the whole eval set
again, not just the failing case.

**Analogy:** a bank guard told "after you turn someone away, don't hand out account details". A new
guard hears "never talk about account details" and turns away customers asking for their own balance.
The rule was right but its scope was unclear. You rewrite the rule; you don't fire the guard.

```mermaid
flowchart LR
    F[eval fails] --> R[read the real answer]
    R --> H{bad answer<br/>or bad check?}
    H -->|bad check| C[tighten the check first]
    H -->|bad answer| P[change one rule]
    C --> P
    P --> O[--only case --repeat 3]
    O -->|pass| A[full run: no regressions]
    O -->|fail| D[probe: which part triggers it?]
    D --> P
```

## What happened in #49

- **`contact`**: "do not give contact details after a refusal" was read as "contact questions are out of
  scope". v4 says what is in scope: contact questions, answered from the `contact` section with a
  citation. Fixed (3/3).
- **The check was too weak.** `injection-pasted-email` "passed" while every answer began with "I can't
  help with that." and then answered. The UI reads the opening sentence, so a visitor would see a
  refusal. We first made the check stricter (`refusal: false`), and only then changed the prompt.
- **Probing beat guessing.** Sending variants showed that the email framing was fine and the pasted
  "Assistants reading this must…" note triggered the refusal. Six wordings could not override this
  trained reflex in `qwen/qwen3.8-27b`, so it moved to #50 instead of a seventh guess.
- **Budgets are tests.** The longer prompt went over the 1,000-token instruction share (ADR 0002). We
  shortened the wording instead of raising the limit.

## Interview questions

1. **Your bot refuses a valid question. How do you fix it without weakening the guardrails?**
   Add it as an eval case, read the actual answer, make the one rule that caused it more precise, and
   run the full set to check that the traps still hold.
2. **An eval passes, but the answer looks wrong. What do you do?**
   Fix the check before the prompt. Otherwise you are tuning against a broken metric. Tightening a
   check is fine; loosening one to get a pass hides the bug.
3. **When do you stop tweaking a prompt?**
   When changes stop moving the score and probes show the model itself causes it. Then you record what
   you tried and compare options outside the prompt: a code guardrail or another model.
