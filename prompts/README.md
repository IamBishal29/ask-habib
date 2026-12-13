# prompts

System prompts as Markdown files, loaded by `lib/prompts`. Each file starts with a version
header, and `id` must match the file name:

```
---
id: chat-system
version: 1
---
```

`{{slots}}` are filled by the server; a missing or unknown slot is an error.

Changing a prompt that is already on `main`: raise `version`, run `pnpm evals`, and note the
scores in the PR.
