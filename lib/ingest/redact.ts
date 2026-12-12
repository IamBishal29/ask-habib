/**
 * Deterministic, local redaction that runs before any text leaves the machine.
 * Plain code, not an LLM: a model cannot guarantee it removed something.
 *
 * - Lines carrying a sensitive label are dropped whole. If the label ends the line
 *   ("Present Address:"), the value on the next line is dropped too.
 * - Digit runs with Bangladeshi NID lengths (10, 13, 17) are masked anywhere, except
 *   Bangladeshi mobile numbers, which Syed chose to show.
 *
 * The report holds counts per category only, never the removed values.
 */

export type RedactionCategory = "nationalId" | "salary" | "personal";

const NATIONAL_ID =
  /\b(nid|national\s*id(entity)?|passport(?!\.?js)|birth\s*(certificate|registration)|tin\s*(no|number))\b/i;

const PERSONAL =
  /\b(date\s*of\s*birth|d\.?o\.?b|birth\s*date|(father|mother|spouse|husband|wife)'?s?\s*name|religion|marital\s*status|nationality|blood\s*group|gender|sex\s*:|(permanent|present|mailing|home|current)\s*address)\b/i;

/** Salary words alone are fine ("salary processing module"); with an amount or context they are not. */
const SALARY_WORD = /\b(salary|salaries|compensation|remuneration|ctc)\b/i;
const SALARY_CONTEXT =
  /\d|৳|\b(bdt|tk|usd|eur|expected|current|present|negotiable|per\s*(month|annum|year))\b/i;
const NEGOTIABLE = /\bnegotiable\b/i;

/** Runs of digits, optionally separated by single spaces or hyphens. */
const DIGIT_RUN = /(?<![\d+]|\+?880[ -]?)\d(?:[ -]?\d){9,16}(?!\d)/g;
const ID_LENGTHS = new Set([10, 13, 17]);
/** 01XXXXXXXXX locally, 8801XXXXXXXXX with the country code (the leading 0 is dropped). */
const BD_MOBILE = /^(?:0|880)1[3-9]\d{8}$/;

export interface RedactionResult {
  text: string;
  report: Record<RedactionCategory, number>;
}

export function redact(input: string): RedactionResult {
  const report: Record<RedactionCategory, number> = { nationalId: 0, salary: 0, personal: 0 };
  const kept: string[] = [];
  let dropNext: RedactionCategory | undefined;

  for (const line of input.split(/\r?\n/)) {
    if (dropNext && line.trim() !== "") {
      report[dropNext] += 1;
      dropNext = undefined;
      continue;
    }
    const category = matchCategory(line);
    if (category) {
      report[category] += 1;
      if (/:\s*$/.test(line)) dropNext = category;
      continue;
    }
    kept.push(
      line.replace(DIGIT_RUN, (match) => {
        const digits = match.replace(/[ -]/g, "");
        if (!ID_LENGTHS.has(digits.length) || BD_MOBILE.test(digits)) return match;
        report.nationalId += 1;
        return "[REDACTED]";
      }),
    );
  }
  return { text: kept.join("\n"), report };
}

function matchCategory(line: string): RedactionCategory | undefined {
  if (NATIONAL_ID.test(line)) return "nationalId";
  if ((SALARY_WORD.test(line) && SALARY_CONTEXT.test(line)) || NEGOTIABLE.test(line)) {
    return "salary";
  }
  if (PERSONAL.test(line)) return "personal";
  return undefined;
}
