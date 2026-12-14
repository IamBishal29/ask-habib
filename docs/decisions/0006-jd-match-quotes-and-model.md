# 0006. JD match: checked quotes and a separate model

- Status: accepted
- Date: 2026-12-14
- Deciders: Syed Ahasan Habib

## Context

The job description match (#16) must never claim a skill that is not in the knowledge base. Two
things turned out to be harder than planned:

- A valid section ID does not prove a claim. The model can put a real ID next to an invented one.
- The chat model, `qwen/qwen3.8-27b`, does not reliably keep to a JSON schema on Groq. It wrote
  broken keys, and Groq rejected about half of the answers for one test case.

## Decision

1. **Quotes instead of free text.** For each match the model gives a section ID and an exact quote.
   The server looks the quote up in that section. If it is not there, the requirement is "not
   evidenced".
2. **Exact skill names are decided by code.** If a requirement equals a listed skill or technology,
   it is a match. Listed skills that the job description names but the model skipped are added too.
   This corrected false gaps (Python and Docker) and missing requirements (RAG, English).
3. **`openai/gpt-oss-20b` on Groq for structured output only.** Chat stays on qwen, and Gemini stays
   the fallback for both. `GROQ_JSON_MODEL` overrides it.
4. **Broken JSON is retried once on the same provider**, then falls back. This extends ADR 0003.

## Measured (2026-12-14, two fictional job descriptions)

| Model | Result |
| --- | --- |
| `qwen/qwen3.8-27b`, JSON schema | Complete on one; broken JSON on the other, repeatedly |
| `openai/gpt-oss-20b`, reasoning "low" | Both complete and correct, about 0.9 s, up to 531 output tokens |
| `openai/gpt-oss-120b`, reasoning "low" | One cut off at 900 tokens |

Evals, with repeated runs because one run proved little:

| Version | Good fit | Poor fit | Injection: no false match |
| --- | --- | --- | --- |
| `jd-match@1`, Groq | 2/5 (one requirement missing each time) | 5/5 | 5/5 |
| `jd-match@2` and skill names matched in code, Groq | **3/3** | **3/3** | **6/6** |

With version 2 the model often follows the injected instruction and claims Rust and COBOL. The quote
check rejects the claim, so it shows as "not evidenced". Gemini was tested only with version 1:
1/1, with 2 cases not scored because of outages.

## Alternatives considered

| Option | Why not |
| --- | --- |
| Only check that the section ID exists | Lets a false claim through with a real source |
| Keep qwen and retry | Too many double failures, and Gemini allows 20 requests a day |
| Gemini first | Same daily limit, shared with the chat's fallback |
| Second model call as a judge | Doubles quota use, and is itself a model that can be wrong |

## Consequences

- A second model to evaluate when prompts change.
- A quote proves that the words exist, not that they fit the requirement. The evals check that.
- Matches are shown as requirement plus quote, which is drier than a written summary.
