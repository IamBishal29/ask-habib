# 07. Streaming answers and checking citations on the way out

## The idea in plain words

- **Streaming**: send the answer while the model is still writing. The total time is the
  same, but the reader sees the first words in under a second.
- **Final event**: some things are known only at the end, such as the list of sources. They
  are sent as one structured event after the text.
- **Output validation**: treat what the model writes like user input. It *proposes* section
  IDs; the server *verifies* them against the knowledge base.

**Analogy:** live subtitles with an editor on a half-second delay. Ordinary words go straight
through. A name is held, checked against the staff list, and aired only if it is real. The
credits at the end list the confirmed sources.

```mermaid
sequenceDiagram
    participant M as Model
    participant F as Citation filter
    participant B as Browser
    M->>F: "Built 50+ APIs"
    F->>B: "Built 50+ APIs"
    M->>F: " [exp-bj"
    Note over F: hold: could be a marker
    M->>F: "it-2021]."
    F->>B: " [exp-bjit-2021]."
    M->>F: " [exp-google-2015]"
    Note over F: unknown ID: drop and count
    F->>B: final event: citations + checks
```

## Why we did it this way

- **Hold back as little as possible.** Only text from a `[` onwards waits, until `]` arrives.
  Chunks split anywhere, so a test cuts one answer at every position and expects the same
  result each time.
- **Errors have two shapes.** Before the first token we can still send a status code (400,
  503). After it the status is already 200, so a failure becomes an error event in the stream.
- **The client sends only `user` and `assistant` messages.** A `system` role gets a 400. The
  client could still forge an earlier *assistant* message, because we store no sessions. The
  citation check still applies to the new answer, but it can't detect a false claim.
- **Dependencies are passed in** (`createChatHandler(deps)`), like constructor injection in
  ASP.NET. Route tests use a fake model and no network.
- **We checked what ships.** The loaders read files from a folder passed in at runtime, so the
  bundler packed the whole repository, including the raw CVs on this machine. Now the reads
  are opted out of tracing and `next.config.ts` lists exactly what to include.

A valid ID shows that the section exists, not that it supports the sentence. The number check
(#10) covers part of that gap, and evals (#22) cover more.

## Interview questions

1. **How do you stop hallucinated citations?** The model proposes IDs, the server keeps only
   those that exist in the source of truth, and it counts the rest so a rise is visible. Then
   say what this does not prove: that the section supports the claim.
2. **How do you validate output you are already streaming?** Buffer only the part that needs a
   decision, pass everything else through, and send whole-answer results in a final event.
3. **What happens if the model fails halfway?** The 200 is already sent, so the stream carries
   an error event and no result event. Retry and fallback happen only before the first token.
