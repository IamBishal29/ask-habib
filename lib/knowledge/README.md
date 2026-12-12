# lib/knowledge

Loads the reviewed files in `knowledge/`, validates them with Zod, exposes sections by
ID, and renders the prompt context. A test fails CI if the rendered context passes the
token budget in `docs/decisions/0002-full-context-not-rag.md`. Built in M1.
