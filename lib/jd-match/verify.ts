import { z } from "zod";

import { renderSections, type KnowledgeBase } from "@/lib/knowledge";

import { JD_LIMITS, type Evidence, type JdMatchResult } from "./types";

/**
 * What the model fills in. There is no field for free text about Habib: the model can only
 * point at the knowledge base and quote it. Providers support a subset of JSON Schema, so
 * lengths are checked in `verifyAssessment`.
 */
export const assessmentSchema = z.object({
  requirements: z.array(
    z.object({
      requirement: z.string(),
      status: z.enum(["match", "gap"]),
      evidence: z.array(z.object({ sectionId: z.string(), quote: z.string() })),
    }),
  ),
});
export type Assessment = z.infer<typeof assessmentSchema>;

const MAX_REQUIREMENT_CHARS = 160;
const MAX_EVIDENCE = 3;

/**
 * Sorts the model's assessment into matches, gaps and "not evidenced". A match survives only
 * if a quote really occurs in the section it names, so an invented skill cannot pass, whatever
 * the model or the job description says.
 */
export function verifyAssessment(
  assessment: Assessment,
  jobDescription: string,
  kb: KnowledgeBase,
): JdMatchResult {
  const texts = renderSections(kb);
  const named = indexSkillNames(kb);
  const result: JdMatchResult = { matches: [], notEvidenced: [], gaps: [], citations: [] };
  const seen = new Set<string>();
  const cited = new Set<string>();

  for (const item of assessment.requirements) {
    if (seen.size === JD_LIMITS.requirements) break;
    const requirement = shorten(item.requirement);
    if (!requirement || seen.has(requirement.toLowerCase())) continue;
    seen.add(requirement.toLowerCase());

    const evidence =
      item.status === "gap"
        ? []
        : item.evidence.flatMap(({ sectionId, quote }): Evidence[] => {
            const id = sectionId.replace(/[[\]\s]/g, "");
            const text = texts.get(id);
            return text && containsQuote(text, quote)
              ? [{ sectionId: id, quote: quote.trim() }]
              : [];
          });
    // The knowledge base lists exactly this skill, so the model's opinion is not needed. This
    // corrects false gaps, and real quotes that do not name the skill.
    const listed = named.get(requirement.toLowerCase());
    if (listed && !evidence.some(({ quote }) => containsQuote(quote, requirement))) {
      evidence.unshift(listed);
    }

    if (evidence.length === 0 && item.status === "gap") {
      result.gaps.push({ requirement });
      continue;
    }
    if (evidence.length === 0) {
      result.notEvidenced.push({ requirement });
      continue;
    }
    result.matches.push({ requirement, evidence: evidence.slice(0, MAX_EVIDENCE) });
    for (const { sectionId } of evidence.slice(0, MAX_EVIDENCE)) cited.add(sectionId);
  }

  // The model sometimes skips a requirement. Skills that are named in both texts need no model.
  for (const listed of named.values()) {
    const covered = result.matches.some((m) => containsQuote(m.requirement, listed.quote));
    if (covered || !containsQuote(jobDescription, listed.quote)) continue;
    result.matches.push({ requirement: listed.quote, evidence: [listed] });
    cited.add(listed.sectionId);
  }

  result.citations = [...cited].flatMap((id) => kb.sections.get(id) ?? []);
  return result;
}

/**
 * Every listed skill, technology and spoken language, with the best place to see it: in use
 * before in a list.
 */
function indexSkillNames(kb: KnowledgeBase): Map<string, Evidence> {
  const index = new Map<string, Evidence>();
  const add = (sectionId: string, names: string[]) => {
    for (const name of names) {
      const key = name.toLowerCase();
      if (!index.has(key)) index.set(key, { sectionId, quote: name });
    }
  };
  for (const { id, tech } of [...kb.experience, ...kb.projects]) add(id, tech);
  for (const { id, items } of kb.skills) add(id, items);
  for (const { id, language } of kb.languages) add(id, [language]);
  return index;
}

/**
 * Whole words only: "Java" must not be found in "JavaScript", nor "C" in "C#". Ignores case,
 * spacing and typographic variants, which models change on their own.
 */
export function containsQuote(text: string, quote: string): boolean {
  const needle = normalise(quote);
  if (!/[\p{L}\p{N}]/u.test(needle)) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}#+])`, "u").test(normalise(text));
}

function normalise(text: string): string {
  return text
    .replace(/[‐-―]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function shorten(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX_REQUIREMENT_CHARS) return clean;
  return `${clean.slice(0, MAX_REQUIREMENT_CHARS - 1).trimEnd()}…`;
}
