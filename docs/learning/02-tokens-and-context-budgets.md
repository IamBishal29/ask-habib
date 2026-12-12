# 02. Tokens, context budgets and deterministic prompts

## The idea in plain words

LLMs read and bill in **tokens**, pieces of words. For English, 1 token is about 4
characters. Context windows, free-tier limits and costs are all counted in tokens.

A **context budget** is the most tokens we allow one part of the prompt to use. Ours: the
rendered knowledge base may use at most **5,000 tokens**, with a warning above 4,000
(revised down from 8,000 in #7, after measuring Groq's real limit of 8,000 tokens/minute)
(ADR 0002).

**Analogy:** a suitcase with a weight limit. Gemini is a huge suitcase, but the backup
flight (Groq) has a strict per-minute baggage allowance. If the bag only fits the big
airline, the backup can't carry it on the day the first flight is cancelled. So CI weighs
the bag on every build.

```mermaid
flowchart LR
    KB[knowledge/*.yaml] --> L[loadKnowledgeBase]
    L --> R[renderKnowledgeContext<br/>deterministic Markdown]
    R --> E["estimateTokens<br/>ceil(chars / 4)"]
    E --> C{checkBudget}
    C -->|≤ 4,000| OK[ok]
    C -->|4,001-5,000| W[warn in test output]
    C -->|> 5,000| F[CI fails]
```

## Why we did it this way

- **The fallback sets the budget**, not the biggest context window: the smallest limit in
  the provider chain decides whether a fallback request can succeed.
- **chars / 4 is a deliberate overestimate**: cheap, needs no tokenizer dependency, and
  errs on the safe side. A real tokenizer can replace it without changing the budget.
- **Deterministic rendering** (fixed order, no timestamps): reproducible evals, provider
  prompt caching of identical prefixes, and a snapshot file that shows exactly what the
  model sees (`lib/knowledge/__fixtures__/valid.context.md`).
- **`[section-id]` markers in headings**: the model copies these into citations, and the
  citation validator (#9) checks them against the knowledge base.
- **Markdown instead of JSON** in the prompt: fewer tokens (no quotes or braces), and
  models follow headings well.
- The budget test runs on the **real** knowledge base and skips until it exists (#6).

## Interview questions

1. **Why not just use the biggest context window available?** Cost, latency and limits
   scale with input tokens, and the fallback provider has a much smaller per-minute token
   limit. A budget keeps every provider in the chain usable.
2. **Why should prompt assembly be deterministic?** Same data must produce the same prompt,
   or eval score changes can't be attributed to a cause. It also allows prefix caching
   and snapshot tests.
3. **How would you count tokens precisely, and why didn't you?** Use the provider's
   tokenizer or token-count API. Each provider tokenizes differently, so a conservative
   character estimate with a margin is simpler and safe for a budget check.
