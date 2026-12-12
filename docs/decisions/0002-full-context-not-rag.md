# 0002. Full-context grounding instead of RAG

- Status: accepted (budget revised 2026-12-12 in #7, see "Revision")
- Date: 2026-12-12
- Deciders: Syed Ahasan Habib

## Context

The bot must answer only from Syed's reviewed CV data and cite where each fact came from.
The knowledge base is small: CVs and project notes, roughly 10-20 pages. The usual
approach is RAG (retrieval-augmented generation): split documents into chunks, embed
them, store them in a vector database, and retrieve the top chunks for each question.

RAG's main failure mode is the **retrieval miss**: the right chunk is not retrieved, so the
model either refuses a question it could answer or fills the gap from its own memory
(hallucination). For a corpus this small, retrieval adds that risk and a database without
adding value.

## Decision

Send the **whole reviewed knowledge base** in the system prompt on every request. Each
section carries a stable ID (for example `exp-acme-2021`, `proj-askhabib`); the model
cites IDs and the server keeps only IDs that exist.

### Token budget

| Item | Budget |
| --- | --- |
| Knowledge base (rendered prompt context) | **at most 5,000 tokens** (CI fails above this) |
| Warning threshold | 4,000 tokens (test prints a warning) |
| System prompt instructions | about 1,000 tokens |
| Conversation history | last 6 turns, cut to about 1,500 tokens |
| Max output | 600 tokens (chat), 900 tokens (JD match) |
| **Total per request** | **about 8,000 tokens** |

Why 5,000 and not more: Gemini Flash has a context window of a million tokens or more, so
Gemini is not the limit. The **Groq fallback** is: Groq's free tier limits **tokens per
minute** per model. A request above that would fail just when we need the fallback, so the
budget keeps one full request within the fallback's per-minute allowance.

### Revision (2026-12-12, issue #7)

The first version set 8,000 / 6,000, assuming Groq allowed 6,000-12,000 TPM. Measured from
Groq's `x-ratelimit-limit-tokens` header in #7: **8,000 TPM** for every free chat model
(`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`). A full 11,000-token
request would not fit, so the budget is now 5,000 (warn 4,000) and a full request is about
8,000 tokens. The reviewed knowledge base is about 2,400 tokens, so this leaves room to
grow. Re-measure if Groq's limits change, and update this ADR and
`lib/knowledge/budget.ts` together.

Measuring: the test renders the knowledge-base context exactly as the prompt uses it and
estimates tokens as `ceil(characters / 4)`, which is a little high for English text.
A real tokenizer can replace the estimate later without changing the budget.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Full context (chosen)** | No retrieval misses; no database; simple to test; citations map directly to sections | Cost and latency grow with knowledge-base size; capped by the smallest provider limit | Best fit for a corpus under 10k tokens |
| Vector RAG (pgvector, Upstash Vector, Pinecone) | Scales to large corpora; a well-known pattern | Retrieval misses; chunking and embedding to tune; another service | Rejected now; documented exit path |
| Keyword search (BM25) + LLM | No embeddings | Same miss risk; synonyms ("C#" vs ".NET") | Rejected |
| Fine-tuning on CV data | No prompt tokens | Expensive, opaque, cannot cite, stale when the CV changes, hallucinates confidently | Rejected |

## Consequences

- Every request pays for about 8k input tokens. That is fine on free tiers at portfolio
  traffic; provider-side prompt caching may cut it further.
- The knowledge base must stay concise. The ingest and review step favours facts over
  prose.
- **Exit path**: if the knowledge base passes the budget and cannot be trimmed, write a
  new ADR moving to section-level retrieval (embed sections, not arbitrary chunks, so
  citation IDs stay the same).

## Interview angle

"Why no RAG?" Because the corpus fits in context and retrieval only adds a failure mode.
Choose RAG when the data does not fit, changes often, or needs access control per chunk.
