# prompts

System prompts as Markdown files, loaded by `lib/prompts`. Each file starts with a version
header, and `id` must match the file name:

```
---
id: chat-system
version: 1
---
```

Changing a prompt that is already on `main`: raise `version`, run `pnpm evals`, and note the
scores in the PR.
