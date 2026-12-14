import { renderKnowledgeContext, type KnowledgeBase } from "@/lib/knowledge";

import type { SystemPrompt } from "./chat";
import { fillSlots } from "./fill";
import { loadPrompt } from "./load";

/** Fills the JD match prompt with the whole knowledge base (ADR 0002). */
export async function buildJdMatchPrompt(kb: KnowledgeBase, dir?: string): Promise<SystemPrompt> {
  const prompt = await loadPrompt("jd-match", dir);
  return {
    system: fillSlots(prompt, { knowledge: renderKnowledgeContext(kb).trim() }),
    promptVersion: prompt.ref,
  };
}
