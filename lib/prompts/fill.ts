import { PromptError, type Prompt } from "./load";

/**
 * Replaces every `{{slot}}`. Slots and values must match one to one, so a renamed slot fails
 * loudly. Values are inserted literally and never scanned for slots themselves.
 */
export function fillSlots(prompt: Prompt, values: Record<string, string>): string {
  const fail = (problem: string) => new PromptError(`${prompt.id}.md`, problem);
  const used = new Set<string>();
  const text = prompt.body.replace(/\{\{(\w+)\}\}/g, (_, slot: string) => {
    const value = values[slot];
    if (value === undefined) throw fail(`no value for {{${slot}}}`);
    if (used.has(slot)) throw fail(`{{${slot}}} occurs more than once`);
    used.add(slot);
    return value;
  });
  const missing = Object.keys(values).filter((slot) => !used.has(slot));
  if (missing.length > 0) throw fail(`missing slot {{${missing.join("}}, {{")}}}`);
  return text;
}
