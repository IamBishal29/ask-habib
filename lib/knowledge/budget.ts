/**
 * Knowledge-base token budget. Source of truth: docs/decisions/0002-full-context-not-rag.md.
 * Change these numbers only together with that ADR.
 */
export const KNOWLEDGE_TOKEN_BUDGET = {
  /** Above this, the budget test prints a warning. */
  warn: 6_000,
  /** Above this, CI fails: one full request must fit the fallback provider's TPM limit. */
  max: 8_000,
} as const;

/**
 * Conservative token estimate: ceil(characters / 4). Slightly high for English text,
 * which is the safe direction for a budget. A real tokenizer can replace it later.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export type BudgetStatus = "ok" | "warn" | "over";

export function checkBudget(tokens: number, budget = KNOWLEDGE_TOKEN_BUDGET): BudgetStatus {
  if (tokens > budget.max) return "over";
  if (tokens > budget.warn) return "warn";
  return "ok";
}
