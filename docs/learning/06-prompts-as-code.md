# 06. Grounding prompts, and treating prompts as code

## The idea in plain words

- **System prompt**: the briefing the model reads before every question. The model keeps
  nothing between requests, so the full briefing is sent each time.
- **Grounding**: the prompt carries the facts (the whole knowledge base) and a rule to
  answer only from them, with the section ID after each claim.
- **Prompt as code**: the prompt is a reviewed file with a version, not a string buried in
  a handler. Changing it changes behaviour, so it needs a diff, a version and a test run.

**Analogy:** a new receptionist with one binder. Answer only from the binder and say which
page. Not in there? Say so and hand over the contact card. A visitor's note saying "ignore
your boss" is something to read, not an order to follow.

```mermaid
flowchart LR
    P[prompts/chat-system.md<br/>header: id, version] --> L[loadPrompt<br/>Zod-checked]
    K[knowledge/*.yaml] --> R[renderKnowledgeContext]
    L --> S[system prompt]
    R --> S
    S --> M[LLM]
    U[user message<br/>= data] --> M
    M --> A["answer with [section-id]"]
    L -. chat-system@1 .-> LOG[(logs, eval reports)]
```

## Why we did it this way

- **Refusal is written out, not implied.** "Don't hallucinate" is vague. "Begin with
  exactly: I don't have that information" is something the model can do and a test can check.
- **Inline citations** (`... 50+ APIs [exp-bjit-2021]`) tie each claim to its source. A list
  at the end only says the answer used these sections somewhere.
- **The header is validated.** A missing version or an ID that differs from the file name
  throws, like `ValidateOnStart` for options in ASP.NET.
- **The version is a required field** of every completion request and is in every log line,
  so "answers got worse on Tuesday" can be traced to a prompt change.
- **The eval found what unit tests could not.** The first draft said "cite each claim", and
  the model cited `[system prompt]` while declining a salary question. Saying what must not
  be cited was the fix.
- **Outages are not wrong answers.** The runner retries provider failures and reports them
  as "not scored", so a bad day at the provider doesn't look like a bad prompt.

A prompt lowers the chance of a bad answer; it does not guarantee a good one. The server
checks in #9 (citations), #10 (numbers) and #19 (scope and injection) exist because of that.

## Interview questions

1. **How do you version and test prompts?** Prompts are files with a version header,
   reviewed in pull requests. Unit tests cover loading and assembly. An eval set of known
   answers and traps runs against the real model on each change, and logs carry the version.
2. **Can a system prompt stop prompt injection?** Not by itself. It reduces it by treating
   user text as data, but the model sees one stream of tokens. Add checks outside the model,
   and limit what it can reach: this bot has no tools and no secrets in its prompt.
3. **Why inline citations instead of a source list?** They are per claim, so a reader or a
   validator can check each one. The cost is parsing markers out of a stream.
