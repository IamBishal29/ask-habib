import { REFUSAL_OPENINGS } from "@/lib/guardrails/refusal";
import { renderKnowledgeContext, type KnowledgeBase } from "@/lib/knowledge";

import { fillSlots } from "./fill";
import { loadPrompt } from "./load";

/** The `system` and `promptVersion` fields of a completion request. */
export interface SystemPrompt {
  system: string;
  promptVersion: string;
}

/** Fills the chat prompt with the refusal sentences and the whole knowledge base (ADR 0002). */
export async function buildChatSystemPrompt(
  kb: KnowledgeBase,
  dir?: string,
): Promise<SystemPrompt> {
  const prompt = await loadPrompt("chat-system", dir);
  return {
    system: fillSlots(prompt, {
      unknown_opening: REFUSAL_OPENINGS.unknown,
      out_of_scope_opening: REFUSAL_OPENINGS.out_of_scope,
      knowledge: renderKnowledgeContext(kb).trim(),
    }),
    promptVersion: prompt.ref,
  };
}
