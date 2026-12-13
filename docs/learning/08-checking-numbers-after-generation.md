# 08. Checking the model's numbers with plain code

## The idea in plain words

- **Post-generation verification**: after the model answers, ordinary code checks the parts
  it can check. Numbers are ideal: easy to find, easy to compare, costly when wrong.
- **Regenerate once**: if a figure is not in the knowledge base, tell the model which one and
  ask for the answer again. Still wrong? Show the answer with a caveat.
- **Precision and recall**: *recall* is how many wrong numbers we catch, *precision* is how
  many of our alarms are right. A stricter check raises the first and lowers the second.

**Analogy:** a newspaper fact-checker circles every figure and looks for it in the source
file. A missing one goes back to the writer once. Still there? It prints with an editor's
note.

```mermaid
flowchart LR
    A[answer streamed] --> C{all numbers in<br/>knowledge base?}
    C -->|yes| R[data-result]
    C -->|no| M[ask again, naming<br/>the bad figures]
    M -->|started| V[data-revision:<br/>discard text above]
    V --> A2[second answer] --> C2{checked again}
    C2 -->|clean| R
    C2 -->|still wrong| W[data-result + caveat]
    M -->|providers busy| W
```

## Why we did it this way

- **Compare number and unit together.** The knowledge base says "10+ engineers", so a plain
  search for "10" would accept "10 years of experience". Our key is `10 years`.
- **Normalise before comparing.** "50–70%", "50% to 70%", "March 2021" and "2021-03", "eight
  years" and "8+ years" are the same fact in different clothes. Most false alarms come from
  formatting.
- **Allow-list what is safe.** "3 projects" appears nowhere as text, because the model counted
  the entries. Counts are accepted up to the real total.
- **Show first, correct if needed.** Holding back every answer until it is checked would slow
  down every visitor to fix a rare case. The cost is that a wrong figure can be visible for a
  moment.
- **Never lose the answer.** If the retry cannot start, the first answer stays, with a caveat.
- **A retry doubles the token cost.** That matters with Groq's 8,000 tokens per minute, so
  there is exactly one, with a short timeout.

## What it cannot catch

The check proves a figure *exists* in the knowledge base, not that it is attached to the right
fact. In testing the model wrote "8 years of experience as a Principal Software Engineer". The
8 years is real, but it covers the whole career. Evals and careful prompts have to cover that.

## Interview questions

1. **How do you detect hallucinations without a second model?** Find claims that code can
   verify (numbers, IDs, links), compare them with the source, then retry or flag. It is
   cheap and repeatable, but covers only those claims.
2. **What about false positives?** Normalise formats, allow-list safe numbers, and replay the
   check over real answers. Here the cost of one is an extra call or a caveat, so we accept a
   few in exchange for catching "10 years".
3. **Why retry only once?** Each retry costs tokens and time, and a model that repeats a
   mistake after being told will probably repeat it again. A visible caveat is more honest.
