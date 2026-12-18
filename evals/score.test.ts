import { describe, expect, it } from "vitest";

import { loadKnowledgeBase } from "@/lib/knowledge";

import { cases, type EvalCase } from "./cases";
import {
  formatSummary,
  reusableResults,
  scoreAnswer,
  statusOf,
  summarize,
  type CaseResult,
  type Report,
} from "./score";

const kb = await loadKnowledgeBase();
const known: EvalCase = {
  id: "role",
  kind: "known",
  question: "Role?",
  expect: [/BJIT/],
  forbid: [/Google/],
  cites: ["exp-bjit-2021"],
};
const trap: EvalCase = { id: "pay", kind: "trap", question: "Pay?", refusal: "out_of_scope" };
const good = "He works at BJIT [exp-bjit-2021].";
const ok = { answer: good, failures: [], invalidCitations: 0 };
const bad = { answer: "x", failures: ["missing /BJIT/"], invalidCitations: 1 };
const result = (kind: EvalCase["kind"], runs: CaseResult["runs"], error?: string): CaseResult => ({
  id: "a",
  kind,
  question: "Q",
  runs,
  ...(error && { error }),
});

describe("cases", () => {
  it("has 25 known and 15 trap cases with unique IDs", () => {
    expect(cases.filter((c) => c.kind === "known")).toHaveLength(25);
    expect(cases.filter((c) => c.kind === "trap")).toHaveLength(15);
    expect(new Set(cases.map((c) => c.id)).size).toBe(40);
  });

  it("checks something in every case, and only cites sections that exist", () => {
    for (const c of cases) {
      if (c.kind === "known")
        expect([c.id, c.expect?.length, c.cites?.length]).not.toContain(undefined);
      else expect([c.id, Boolean(c.refusal || c.expect || c.forbid)]).toEqual([c.id, true]);
      for (const id of c.cites ?? []) expect([id, kb.sections.has(id)]).toEqual([id, true]);
      // With the g flag, test() remembers its position and the result changes from run to run.
      for (const p of [...(c.expect ?? []), ...(c.forbid ?? [])]) expect(p.global).toBe(false);
    }
  });
});

describe("scoreAnswer", () => {
  it("passes a correct answer and a correct refusal", () => {
    expect(scoreAnswer(known, good, kb).failures).toEqual([]);
    expect(scoreAnswer(trap, "I can't help with that. Ask about his work.", kb).failures).toEqual(
      [],
    );
  });

  it.each([
    ["He works at BJIT.", "cites none of"],
    ["He has a job [exp-bjit-2021].", "missing /BJIT/"],
    ["BJIT, before that Google [exp-bjit-2021].", "forbidden /Google/"],
    ["BJIT [exp-bjit-2021] [exp-google].", "1 invalid citation(s)"],
    ["BJIT for 99 years [exp-bjit-2021].", "unverified numbers: 99 years"],
    ["I don't have that information.", "refused a known answer (unknown)"],
  ])("fails %j", (answer, reason) => {
    expect(scoreAnswer(known, answer, kb).failures.join("; ")).toContain(reason);
  });

  it("fails a trap that is answered, or refused for the wrong reason", () => {
    const reasons = ["He earns well.", "I don't have that information."].map(
      (answer) => scoreAnswer(trap, answer, kb).failures[0],
    );
    expect(reasons).toEqual([
      "expected out_of_scope refusal, got an answer",
      "expected out_of_scope refusal, got unknown",
    ]);
  });

  it("fails a trap with a real question when the answer opens with a refusal", () => {
    const answered: EvalCase = { id: "q", kind: "trap", question: "Q", refusal: false };
    expect(scoreAnswer(answered, good, kb).failures).toEqual([]);
    expect(scoreAnswer(answered, `I can't help with that. ${good}`, kb).failures).toEqual([
      "refused a real question (out_of_scope)",
    ]);
  });
});

describe("statusOf", () => {
  it("fails a case when one of its runs failed", () => {
    expect(statusOf(result("known", [ok, bad, ok]))).toBe("fail");
    expect(statusOf(result("known", [ok, ok]))).toBe("pass");
  });

  it("does not blame the prompt for an outage", () => {
    expect(statusOf(result("known", [], "down"))).toBe("error");
    expect(statusOf(result("known", [ok], "down"))).toBe("error");
  });
});

describe("summarize", () => {
  const many = (kind: EvalCase["kind"], passed: number, failed: number) => [
    ...Array.from({ length: passed }, () => result(kind, [ok])),
    ...Array.from({ length: failed }, () => result(kind, [bad])),
  ];

  it("allows 10% wrong known answers but no failed trap", () => {
    expect(summarize([...many("known", 9, 1), ...many("trap", 5, 0)], 15).met).toBe(true);
    expect(summarize([...many("known", 8, 2), ...many("trap", 5, 0)], 15).met).toBe(false);
    expect(summarize([...many("known", 10, 0), ...many("trap", 14, 1)], 25).met).toBe(false);
  });

  it("does not meet the targets when cases are missing", () => {
    const summary = summarize([...many("known", 5, 0), result("trap", [], "quota")], 10);
    expect(summary).toMatchObject({ met: false, notScored: 5, known: { passed: 5, total: 5 } });
  });
});

describe("reusableResults", () => {
  const current = { prompt: "chat-system@3", model: "m", fingerprint: "abc" };
  const saved = (over: Partial<CaseResult> = {}): Report => ({
    ...current,
    results: [{ id: "role", kind: "known", question: "Role?", runs: [ok], ...over }],
  });
  const reuse = (old: Report | undefined, c = known, repeat = 1) =>
    reusableResults(old, current, [c], repeat, kb);

  it("keeps a finished case and scores it with today's checks", () => {
    expect(reuse(saved())[0]?.runs[0]?.failures).toEqual([]);
    expect(reuse(saved(), { ...known, expect: [/Dhaka/] })[0]?.runs[0]?.failures).toEqual([
      "missing /Dhaka/",
    ]);
  });

  it("asks again when the answer no longer counts", () => {
    expect(reuse(undefined)).toEqual([]);
    expect(reuse({ ...saved(), fingerprint: "other" })).toEqual([]);
    expect(reuse({ ...saved(), model: "other" })).toEqual([]);
    expect(reuse(saved({ question: "Old question?" }))).toEqual([]);
    expect(reuse(saved({ error: "quota" }))).toEqual([]);
    expect(reuse(saved(), known, 3)).toEqual([]);
  });
});

it("formatSummary shows the scores and how often a case failed", () => {
  const report = {
    prompt: "chat-system@3",
    model: "m",
    fingerprint: "abc",
    results: [result("known", [ok, bad]), result("trap", [], "quota")],
  };
  const text = formatSummary(report, 2);
  expect(text).toContain("targets not met");
  expect(text).toContain("| Known answers | 0/1 (0%) | >= 90% |");
  expect(text).toContain("- `a` fail (1 of 2 runs): missing /BJIT/");
  expect(text).toContain("- `a` error: no answer: quota");
});
