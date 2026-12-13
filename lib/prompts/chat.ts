import { renderKnowledgeContext, type KnowledgeBase } from "@/lib/knowledge";

import { loadPrompt, PromptError } from "./load";

const SLOT = "{{knowledge}}";

/** The `system` and `promptVersion` fields of a completion request. */
export interface SystemPrompt {
  system: string;
  promptVersion: string;
}

/** Fills the chat prompt with the whole rendered knowledge base (ADR 0002). */
export async function buildChatSystemPrompt(
  kb: KnowledgeBase,
  dir?: string,
): Promise<SystemPrompt> {
  const prompt = await loadPrompt("chat-system", dir);
  const parts = prompt.body.split(SLOT);
  if (parts.length !== 2) {
    throw new PromptError("chat-system.md", `expected ${SLOT} exactly once`);
  }
  return {
    system: parts.join(renderKnowledgeContext(kb).trim()),
    promptVersion: prompt.ref,
  };
}
