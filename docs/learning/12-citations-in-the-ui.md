# 12. Showing citations

## The idea in plain words

- **Grounding** means answering from given facts. **Visible grounding** means the visitor can
  see which facts, and check them.
- **Citation chip**: a small link under the answer that opens the resume section it came from.
- **A citation is a pointer, not a proof.** It says "look here", and a person can then judge.

**Analogy:** a bank statement. You trust it because each line points to a transaction you can
look up, even if you rarely do.

```mermaid
sequenceDiagram
    participant M as Model
    participant S as Server
    participant U as Chat UI
    participant R as /resume
    M->>S: text with [proj-x] [made-up]
    S->>U: text, only real IDs left
    S->>U: final event: citations (ID, kind, title)
    U->>U: chips from the final event only
    U->>R: click opens /resume#proj-x in a new tab
```

## Why we did it this way

- **The server decides, the UI displays.** The chips come from the checked list, never from IDs
  read out of the answer text. In .NET terms: validate in the API and do not trust a value the
  client worked out. Titles come from the knowledge base too, so the model cannot rename a
  source.
- **Chips appear after the check.** While the answer streams there is nothing to click, because
  it may still be withdrawn.
- **One function builds the link.** `resumeSectionUrl()` uses the knowledge-base ID as the
  anchor, and the resume page uses the same IDs.
- **A new tab.** The conversation exists only in the browser's memory. Opening the source in
  the same tab would delete it.
- **Labels that make sense alone.** A screen reader can list all links on a page. "Project:
  ShopAssist (opens the resume in a new tab)" works there, and "[1]" does not.

What it does not do: the check proves that the section exists, not that it supports the
sentence. A model can cite a real section for a wrong claim. The number check catches some of
those cases, the evals measure others, and the chip lets the reader catch the rest.

We show sources per answer, not per sentence. That reads more calmly, but the visitor must work
out which source belongs to which claim. Numbered markers in the text would fix that.

## Interview questions

1. **How do citations build trust?** Users can verify a claim in one click. It also keeps us
   honest: an answer without sources stands out.
2. **Does a valid citation mean the answer is correct?** No. Existence is cheap to check with
   code. Support ("does this section say that?") needs an eval, a judge model or a person.
3. **Why not let the UI read the IDs from the text?** Then there would be two sources of truth,
   and the browser would show IDs nobody checked.
