# 0005. Chat UI libraries

- Status: accepted
- Date: 2026-12-14
- Deciders: Syed Ahasan Habib

## Context

The chat UI (#12) reads the AI SDK stream from `/api/chat`, renders Markdown written by a
model, and offers a dark and a light theme. Model output is untrusted input.

## Decision

- **`@ai-sdk/react` (`useChat`)** for chat state, stopping and errors.
- **`react-markdown` + `remark-gfm`** for answers, with raw HTML and images dropped.
- **`next-themes`** for the theme: system setting first, with a remembered override.
- **Testing Library + jsdom** (dev only) for component tests in Vitest.

## Alternatives considered

| Option | Why not |
| --- | --- |
| `streamdown` | Completes half-typed Markdown, but is heavier and parses raw HTML before sanitising it. We need no HTML at all |
| Own reducer and `fetch` | No dependency, but we would maintain stream parsing, cancelling and error states |
| System theme in CSS only | Visitors could not switch |
| Playwright only | Slower, and not in CI until #23 |

## Consequences

- `@ai-sdk/react` pins an exact `ai` version. Upgrade both together, or two copies of the SDK
  are installed.
- `**bold` can show its asterisks for a moment while it is being typed.
- jsdom has no layout, so the 360 px check stays in Playwright.
