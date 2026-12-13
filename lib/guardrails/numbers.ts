import { renderKnowledgeContext, type KnowledgeBase } from "@/lib/knowledge";

/**
 * Number check: every number, date and percentage in an answer must exist in the knowledge
 * base. Numbers are compared together with their unit, so "10 years" does not pass just
 * because the knowledge base says "10+ engineers".
 *
 * Not covered: a real number attached to the wrong fact, and most numbers written as words.
 */
export type NumberCheck = (answer: string) => string[];

interface FoundNumber {
  /** Normalised form used for comparison, e.g. "8 years", "40%", "2021-04", "4.5.2". */
  key: string;
  /** Short form for messages. Digits, units and month names only, never free text. */
  label: string;
  /** Text right after the number, to recognise counts such as "3 projects". */
  after: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
};

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?!\d)|\d+(?:\.\d+)*`;
const UNIT = String.raw`%|percent\b|-?\s*(?:years?|yrs?|months?)\b|[xkm]\b`;
/** Not part of a name or a longer number: skips S3, EC2 and J2EE, but not "AZ-204". */
const START = String.raw`(?<![\p{L}\d.])`;

const PHONE = /\+\d[\d\s().-]{7,}\d/g;
const ISO_MONTH = /(?<![\d-])(\d{4})-(0[1-9]|1[0-2])(?![\d-])/g;
const NAMED_MONTH =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(?:of\s+)?(\d{4})\b/gi;
const WORD_NUMBER = new RegExp(
  String.raw`\b(${Object.keys(WORDS).join("|")})(?=[\s-]+(?:years?|months?|percent)\b)`,
  "gi",
);
const RANGE = new RegExp(
  String.raw`${START}(${NUM})\+?\s*(?:-|to|and)\s*(${NUM})\+?\s*(${UNIT})`,
  "giu",
);
const SINGLE = new RegExp(String.raw`${START}(${NUM})(st|nd|rd|th)?\+?\s*(${UNIT})?`, "giu");

/** Evens out typography and removes digits that are not claims. */
function clean(text: string): string {
  return text
    .replace(/[‐-―]/g, "-")
    .replace(/[    ]/g, " ")
    .replace(/\[[^[\]\n]*\](?!\()/g, " ") // citation markers
    .replace(/https?:\/\/[^\s)]+|[^\s(]+@[^\s)]+/g, " ") // links and email addresses
    .replace(/^\s*\d+[.)]\s+/gm, "") // ordered list markers
    .replace(/[*_`]/g, "")
    .replace(WORD_NUMBER, (word) => String(WORDS[word.toLowerCase()]));
}

function toKey(value: string, unit = ""): string {
  const number = value.replaceAll(",", "").replace(/^0+(?=\d)/, "");
  const u = unit.toLowerCase().replace(/[\s-]/g, "");
  if (u === "%" || u === "percent") return `${number}%`;
  if (/^y/.test(u)) return `${number} years`;
  if (/^month/.test(u)) return `${number} months`;
  return `${number}${u}`;
}

export function extractNumbers(text: string): FoundNumber[] {
  const found: FoundNumber[] = [];
  const add = (key: string, label = key, after = "") => found.push({ key, label, after });

  let rest = clean(text);
  // Each pass removes what it understood, so a later pass cannot read it differently.
  rest = rest.replace(PHONE, (phone) => {
    add(`+${phone.replace(/\D/g, "")}`, "phone number");
    return " ; ";
  });
  rest = rest.replace(ISO_MONTH, (all, year: string, month: string) => {
    add(`${year}-${month}`);
    return " ; ";
  });
  rest = rest.replace(NAMED_MONTH, (all, name: string, year: string) => {
    const month = MONTHS.indexOf(name.toLowerCase()) + 1;
    add(`${year}-${String(month).padStart(2, "0")}`);
    return " ; ";
  });
  rest = rest.replace(RANGE, (all: string, from: string, to: string, unit: string) => {
    if (/^(19|20)\d\d$/.test(from)) return all; // "in 2021 and 3 years later" is not a range
    add(toKey(from, unit));
    add(toKey(to, unit));
    return " ; ";
  });
  for (const match of rest.matchAll(SINGLE)) {
    const [all, value = "", ordinal, unit] = match;
    if (ordinal) continue; // "1st", "2nd"
    add(toKey(value, unit), undefined, rest.slice(match.index + all.length));
  }
  return found;
}

/** Builds the check once per knowledge base; the returned function lists unverified numbers. */
export function createNumberCheck(kb: KnowledgeBase): NumberCheck {
  const known = new Set<string>();
  for (const { key } of extractNumbers(renderKnowledgeContext(kb))) {
    known.add(key);
    const year = /^(\d{4})-\d{2}$/.exec(key)?.[1];
    if (year) known.add(year);
  }

  // The model may count entries ("3 projects"); allow that up to the real total.
  const counts: [RegExp, number][] = [
    [/^(?:[\w-]+\s+){0,4}projects?\b/i, kb.projects.length],
    [
      /^(?:[\w-]+\s+){0,4}(?:roles?|jobs?|companies|employers?|positions?)\b/i,
      kb.experience.length,
    ],
    [/^(?:[\w-]+\s+){0,4}(?:certifications?|certificates?)\b/i, kb.certifications.length],
    [/^(?:[\w-]+\s+){0,4}awards?\b/i, kb.awards.length],
    [/^(?:[\w-]+\s+){0,4}languages?\b/i, kb.languages.length],
  ];
  const isCount = ({ key, after }: FoundNumber) =>
    /^\d+$/.test(key) && counts.some(([noun, total]) => Number(key) <= total && noun.test(after));

  return (answer) => {
    const unknown = extractNumbers(answer).filter((n) => !known.has(n.key) && !isCount(n));
    return [...new Set(unknown.map((n) => n.label))];
  };
}
