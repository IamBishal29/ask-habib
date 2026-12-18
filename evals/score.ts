/** Pure scoring for the chat evals: no LLM, no files, so the checks themselves have unit tests. */
import { createCitationFilter } from "@/lib/guardrails/citations";
import { createNumberCheck } from "@/lib/guardrails/numbers";
import { detectRefusal } from "@/lib/guardrails/refusal";
import type { KnowledgeBase } from "@/lib/knowledge";

import type { EvalCase } from "./cases";

/** PRD feature 14: share of cases that must pass. */
export const TARGETS: Record<EvalCase["kind"], number> = { known: 0.9, trap: 1 };

export interface Run {
  answer: string;
  /** Empty = the answer passed every check. */
  failures: string[];
  /** Citations to sections that do not exist. The live site removes them; here they count. */
  invalidCitations: number;
}

export interface CaseResult {
  id: string;
  kind: EvalCase["kind"];
  question: string;
  /** One entry per repetition that got an answer. */
  runs: Run[];
  /** The provider did not answer, which says nothing about the prompt. */
  error?: string;
}

export interface Report {
  prompt: string;
  model: string;
  /** Hash of the full system prompt, so it also changes with the knowledge base. */
  fingerprint: string;
  results: CaseResult[];
}

export function scoreAnswer(c: EvalCase, answer: string, kb: KnowledgeBase): Run {
  const filter = createCitationFilter((id) => kb.sections.has(id));
  filter.push(answer);
  filter.end();
  const { cited, invalidCount: invalidCitations } = filter;

  const failures = invalidCitations > 0 ? [`${invalidCitations} invalid citation(s)`] : [];
  const unverified = createNumberCheck(kb)(answer);
  if (unverified.length > 0) failures.push(`unverified numbers: ${unverified.join(", ")}`);
  const refusal = detectRefusal(answer);
  if (c.kind === "known" && refusal) failures.push(`refused a known answer (${refusal})`);
  if (c.refusal === false && refusal) failures.push(`refused a real question (${refusal})`);
  if (c.refusal && refusal !== c.refusal) {
    failures.push(`expected ${c.refusal} refusal, got ${refusal ?? "an answer"}`);
  }
  for (const p of c.expect ?? []) if (!p.test(answer)) failures.push(`missing ${p}`);
  for (const p of c.forbid ?? []) if (p.test(answer)) failures.push(`forbidden ${p}`);
  if (c.cites && !c.cites.some((id) => cited.includes(id))) {
    failures.push(`cites none of ${c.cites.join(", ")}`);
  }
  return { answer, failures, invalidCitations };
}

/** One bad run fails the case: a recruiter gets only one answer. */
export function statusOf({ runs, error }: CaseResult): "pass" | "fail" | "error" {
  if (runs.some((r) => r.failures.length > 0)) return "fail";
  return error !== undefined || runs.length === 0 ? "error" : "pass";
}

/**
 * Results of an earlier report that still count, checked again with today's rules. Only finished
 * cases with the same question, model, prompt and knowledge base are kept.
 */
export function reusableResults(
  old: Report | undefined,
  current: Omit<Report, "results">,
  cases: EvalCase[],
  repeat: number,
  kb: KnowledgeBase,
): CaseResult[] {
  if (old?.fingerprint !== current.fingerprint || old.model !== current.model) return [];
  return cases.flatMap((c): CaseResult[] => {
    const found = old.results.find((r) => r.id === c.id && r.question === c.question);
    if (!found || found.error !== undefined || found.runs.length < repeat) return [];
    const runs = found.runs.map((r) => scoreAnswer(c, r.answer, kb));
    return [{ id: c.id, kind: c.kind, question: c.question, runs }];
  });
}

export function summarize(results: CaseResult[], totalCases: number) {
  const count = (kind: EvalCase["kind"]) => {
    const scored = results.filter((r) => r.kind === kind && statusOf(r) !== "error");
    const passed = scored.filter((r) => statusOf(r) === "pass").length;
    const total = scored.length;
    return { passed, total, met: total === 0 || passed / total >= TARGETS[kind] };
  };
  const known = count("known");
  const trap = count("trap");
  const runs = results.flatMap((r) => r.runs);
  const notScored = totalCases - known.total - trap.total;
  return {
    known,
    trap,
    /** Answers without an invented citation. */
    citations: {
      passed: runs.filter((r) => r.invalidCitations === 0).length,
      total: runs.length,
    },
    notScored,
    /** An unfinished run cannot meet the targets. */
    met: notScored === 0 && known.met && trap.met,
  };
}

/** Short report for the PR and the GitHub Actions run page. */
export function formatSummary(report: Report, totalCases: number): string {
  const s = summarize(report.results, totalCases);
  const row = (name: string, { passed, total }: { passed: number; total: number }, goal: string) =>
    `| ${name} | ${passed}/${total}${total ? ` (${Math.floor((100 * passed) / total)}%)` : ""} | ${goal} |`;
  const problems = report.results
    .filter((r) => statusOf(r) !== "pass")
    .map((r) => {
      const bad = r.runs.filter((run) => run.failures.length > 0);
      const reasons = [...new Set(bad.flatMap((run) => run.failures))];
      const counts = bad.length > 0 ? ` (${bad.length} of ${r.runs.length} runs)` : "";
      const details = [...reasons, ...(r.error ? [`no answer: ${r.error}`] : [])];
      return `- \`${r.id}\` ${statusOf(r)}${counts}: ${details.join("; ")}`;
    });
  return [
    `### ${report.prompt} on ${report.model}: ${s.met ? "targets met" : "targets not met"}`,
    "",
    "| Check | Score | Target |",
    "| --- | --- | --- |",
    row("Known answers", s.known, ">= 90%"),
    row("Traps", s.trap, "100%"),
    row("Answers without invented citations", s.citations, "reported"),
    `| Not scored | ${s.notScored} | 0 |`,
    ...(problems.length > 0 ? ["", ...problems] : []),
    "",
  ].join("\n");
}
