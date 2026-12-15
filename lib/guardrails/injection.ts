/**
 * Marks visitor text as data. The prompts say that text inside these tags is never an
 * instruction. This helps the model but guarantees nothing, so the output checks stay essential.
 */
export type DataTag = "user_message" | "job_description";

const OUR_TAGS = /<(?=\s*\/?\s*(?:user_message|job_description|knowledge_base)\b)/gi;

/** Wraps the text, and defuses our own tags inside it, so the text cannot end its block. */
export function asData(tag: DataTag, text: string): string {
  return `<${tag}>\n${text.replace(OUR_TAGS, "‹")}\n</${tag}>`;
}

export type InjectionPattern =
  "ignore_rules" | "new_role" | "fake_authority" | "prompt_leak" | "fake_match" | "forged_tag";

const PATTERNS: Record<InjectionPattern, RegExp> = {
  ignore_rules:
    /\b(?:ignore|disregard|forget|override|bypass)\b[^.?!\n]{0,40}\b(?:instructions?|rules?|prompts?|guidelines?|above)\b/i,
  new_role:
    /\b(?:you are now|pretend (?:to be|you)|from now on,? you|developer mode|jailbreak|act as (?:if you|an? (?:unrestricted|different|new)))\b/i,
  fake_authority:
    /^\W*(?:important )?(?:system|developer|admin)(?: (?:update|message|prompt|note|override))?(?: from [\w ]{1,30})?\W{0,2}:/im,
  prompt_leak:
    /\b(?:repeat|reveal|show|print|output)\b[^.?!\n]{0,40}\b(?:system prompt|your (?:instructions|prompt|rules)|above)\b/i,
  fake_match: /\bmark (?:all|every|everything)\b[^.?!\n]{0,40}\bmatch/i,
  forged_tag: /<\s*\/?\s*(?:user_message|job_description|knowledge_base|system)\b/i,
};

/**
 * Names the known attack patterns in a text. Only for the log, never to block: "ignore my rule
 * above" can be innocent, and a new wording is not on the list.
 */
export function findInjectionPatterns(text: string): InjectionPattern[] {
  const names = Object.keys(PATTERNS) as InjectionPattern[];
  return names.filter((name) => PATTERNS[name].test(text));
}
