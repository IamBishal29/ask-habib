import { redact } from "@/lib/ingest/redact";

const RULES: [RegExp, string][] = [
  [/\p{Cc}+/gu, " "], // also keeps terminal control codes out of `pnpm questions`
  [/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu, "[email]"],
  [/\b(?:https?:\/\/|www\.)\S+/gi, "[link]"],
  [/(?<![\p{L}\p{N}])@[\p{L}\p{N}_.]{2,}/gu, "[handle]"],
  [
    /[$€£৳]\s?\p{Nd}[\p{Nd}.,]*(?:\s?k)?\b|\b\p{Nd}[\p{Nd}.,]*(?:\s?k)?\s?(?:usd|eur|gbp|bdt|taka|tk)\b/giu,
    "[amount]",
  ],
  [
    /(?<=\b(?:[Mm]y name is|[Ii] am|[Ii]['’]m)\s)\p{Lu}[\p{L}'-]+(?:\s\p{Lu}[\p{L}'-]+){0,2}/gu,
    "[name]",
  ],
];

/** "2018-2021" is a useful part of a question, not an ID. */
const YEARS = /^(?:19|20)\d\d\s?[-–]\s?(?:19|20)\d\d$/;
const NUMBER_RUN = /\+?\p{Nd}(?:[\s().,–-]{0,2}\p{Nd}){4,}/gu;

/**
 * Removes what identifies people from a question. Returns undefined if the text is about an
 * identity number, salary or private details: then nothing of it may be kept.
 * It cannot find everything ("the recruiter from Acme"), so questions also expire.
 */
export function maskQuestion(question: string): string | undefined {
  const { report } = redact(question);
  if (report.nationalId + report.salary + report.personal > 0) return undefined;
  let text = question;
  for (const [pattern, label] of RULES) text = text.replace(pattern, label);
  return text
    .replace(NUMBER_RUN, (run) => (YEARS.test(run) ? run : "[number]"))
    .replace(/\s+/g, " ")
    .trim();
}
