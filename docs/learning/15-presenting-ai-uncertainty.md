# 15. Presenting AI uncertainty

## The idea in plain words

- **Uncertainty is part of the answer.** "Yes, here is the proof", "I think so, but cannot prove
  it" and "I found nothing" are three answers. A UI that shows only yes and no has to hide one.
- **Absence of evidence is not evidence of absence.** "Not in his resume" does not mean "he cannot
  do it".
- **False precision**: a number that looks measured but is not, like "87% match".

**Analogy:** a home inspection report. "8/10, nice house" helps nobody. Three lists do: checked
(with a photo), the seller says so but I could not confirm it, and not seen.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Idle: text too short or too long
    Idle --> Loading: compare
    Loading --> Idle: cancel
    Loading --> Error: AI busy, offline
    Loading --> Done: matches, not evidenced, gaps
    Error --> Loading: try again, text is kept
    Done --> Loading: compare again
```

## Why we did it this way

- **A count, not a score.** "Evidence found for 4 of 5 requirements" can be checked by counting. A
  percentage would suggest that all requirements weigh the same.
- **The source sits next to the claim.** The server proves that a quote exists, not that it fits
  the requirement. The reader can judge that only if the quote is visible.
- **Words and icons, not only colour.** Colour alone fails for colour-blind visitors.
- **No silent cut.** With `maxLength`, the browser drops the end of a long paste. The visitor would
  get a confident report about half a job description, so we show the problem instead.
- **One state at a time.** The state is a union (`idle | loading | error | done`), so "loading and
  error" cannot exist. In .NET terms: a closed record hierarchy with a `switch`, not four booleans.
- **Focus moves to the result.** Otherwise a screen-reader user hears nothing when it arrives.

A real run taught us what the mocks could not: two quotes from one section showed the same link
twice, so quotes are now grouped by source.

## Interview questions

1. **How do you present AI uncertainty?** Separate what is proven, claimed and missing, say what
   each group means, and put the source next to every claim.
2. **Why no match percentage?** Nothing measures it. It would be false precision, and people trust
   numbers more than they should.
3. **Why does the client check the length if the server does too?** The client check is for
   comfort: fast, specific help. The server check is for safety, because anyone can skip the UI.
