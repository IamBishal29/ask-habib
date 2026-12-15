import { OUTCOMES, type QuestionEntry } from "./entry";

const HEADINGS: Record<QuestionEntry["outcome"], string> = {
  unknown: "Not in the knowledge base (gaps to fill)",
  unverified: "Answered with figures that could not be verified",
  failed: "Failed (AI busy or interrupted)",
  out_of_scope: "Out of scope (check for wrong refusals)",
  answered: "Answered",
};
/** What needs attention comes first. */
const ORDER = Object.keys(HEADINGS) as QuestionEntry["outcome"][];

/** Plain text for `pnpm questions`. The same question is listed once, with a count. */
export function formatReport(entries: QuestionEntry[], showAnswered: boolean): string {
  const count = (outcome: string) => entries.filter((e) => e.outcome === outcome).length;
  const lines = [
    `${entries.length} questions: ${OUTCOMES.map((o) => `${count(o)} ${o}`).join(", ")}`,
  ];
  for (const outcome of ORDER) {
    const group = entries.filter((e) => e.outcome === outcome);
    if (group.length === 0 || (outcome === "answered" && !showAnswered)) continue;
    const seen = new Map<string, { text: string; times: number }>();
    for (const { question, topic } of group) {
      const text = question ?? `(text not kept: ${topic ?? "private details"})`;
      const item = seen.get(text.toLowerCase()) ?? { text, times: 0 };
      item.times++;
      seen.set(text.toLowerCase(), item);
    }
    lines.push("", HEADINGS[outcome]);
    const sorted = [...seen.values()].sort((a, b) => b.times - a.times);
    lines.push(...sorted.map(({ text, times }) => `  ${times}x ${text}`));
  }
  if (!showAnswered && count("answered") > 0) lines.push("", "Add --all to list answered ones.");
  return lines.join("\n");
}
