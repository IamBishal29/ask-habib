import { renderKnowledgeContext, type KnowledgeBase } from "@/lib/knowledge";

import { fillSlot } from "./fill";
import { loadPrompt } from "./load";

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
  return {
    system: fillSlot(prompt, "knowledge", renderKnowledgeContext(kb).trim()),
    promptVersion: prompt.ref,
  };
}
