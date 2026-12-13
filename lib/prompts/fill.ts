import { PromptError, type Prompt } from "./load";

/** Replaces `{{slot}}`, which must occur exactly once. `value` is inserted literally. */
export function fillSlot(prompt: Prompt, slot: string, value: string): string {
  const parts = prompt.body.split(`{{${slot}}}`);
  if (parts.length !== 2) {
    throw new PromptError(`${prompt.id}.md`, `expected {{${slot}}} exactly once`);
  }
  return parts.join(value);
}
