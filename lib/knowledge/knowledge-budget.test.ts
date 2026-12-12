import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { KNOWLEDGE_TOKEN_BUDGET, checkBudget, estimateTokens } from "./budget";
import { defaultKnowledgeDir, loadKnowledgeBase } from "./load";
import { renderKnowledgeContext } from "./render";

// Runs against the real, reviewed knowledge base. Skipped until it exists (issue #6).
const hasKnowledgeBase = existsSync(path.join(defaultKnowledgeDir, "profile.yaml"));

describe.skipIf(!hasKnowledgeBase)("real knowledge base (ADR 0002 budget)", () => {
  it(`renders within ${KNOWLEDGE_TOKEN_BUDGET.max} tokens`, async () => {
    const context = renderKnowledgeContext(await loadKnowledgeBase());
    const tokens = estimateTokens(context);
    const status = checkBudget(tokens);

    if (status === "warn") {
      console.warn(
        `Knowledge base is ~${tokens} tokens, above the ${KNOWLEDGE_TOKEN_BUDGET.warn} warning threshold.`,
      );
    }
    expect(status, `~${tokens} tokens; budget ${KNOWLEDGE_TOKEN_BUDGET.max}`).not.toBe("over");
  });
});
