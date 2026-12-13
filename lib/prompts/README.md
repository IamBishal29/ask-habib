# lib/prompts

Loads the versioned files in `prompts/` (`loadPrompt`, header checked with Zod) and builds
the chat system prompt with the knowledge base in it (`buildChatSystemPrompt`). Spread the
result into a `CompletionRequest`: it carries `system` and `promptVersion`.
