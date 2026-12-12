import { describe, expect, it } from "vitest";

import { KNOWLEDGE_TOKEN_BUDGET, checkBudget, estimateTokens } from "./budget";

describe("estimateTokens", () => {
  it("rounds characters / 4 up", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcde")).toBe(2);
  });
});

describe("checkBudget", () => {
  it("matches ADR 0002", () => {
    expect(KNOWLEDGE_TOKEN_BUDGET).toEqual({ warn: 4000, max: 5000 });
  });

  it("is ok up to the warning threshold, warns up to the max, then fails", () => {
    expect(checkBudget(4000)).toBe("ok");
    expect(checkBudget(4001)).toBe("warn");
    expect(checkBudget(5000)).toBe("warn");
    expect(checkBudget(5001)).toBe("over");
  });
});
