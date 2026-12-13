/**
 * The refusal format, defined once. The chat prompt is filled with these sentences and the
 * server recognises them, so the two cannot drift apart.
 */
export const REFUSAL_OPENINGS = {
  /** The knowledge base does not answer the question. */
  unknown: "I don't have that information.",
  /** Salary, identity documents, private life, or not about Habib's work. */
  out_of_scope: "I can't help with that.",
} as const;

export type RefusalReason = keyof typeof REFUSAL_OPENINGS;

/** Ignores formatting and typographic apostrophes, which models add on their own. */
function normalise(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[*_]/g, "")
    .trimStart()
    .toLowerCase();
}

/**
 * Returns why the answer is a refusal, or undefined for a real answer. Only the opening
 * counts: an answer that mentions a missing detail later on is still an answer.
 */
export function detectRefusal(answer: string): RefusalReason | undefined {
  const start = normalise(answer);
  const reasons = Object.keys(REFUSAL_OPENINGS) as RefusalReason[];
  return reasons.find((reason) => start.startsWith(normalise(REFUSAL_OPENINGS[reason])));
}
