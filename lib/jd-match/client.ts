import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api/error-message";

import { JD_LIMITS, type JdMatchResult } from "./types";

const MAX_QUOTE_CHARS = 220;

/** Numbers as shown to the visitor, e.g. "6,000". */
export const formatCount = (count: number) => count.toLocaleString("en-US");

/** The length the server checks: without surrounding whitespace. */
export const jdLength = (text: string) => text.trim().length;

/** Says how to fix a job description the server would reject, or undefined if it is fine. */
export function lengthProblem(text: string): string | undefined {
  const length = jdLength(text);
  if (length === 0) return "Paste a job description first.";
  if (length < JD_LIMITS.minChars) {
    return `This is too short to compare. Use at least ${JD_LIMITS.minChars} characters.`;
  }
  if (length > JD_LIMITS.maxChars) {
    const excess = formatCount(length - JD_LIMITS.maxChars);
    return `This is ${excess} characters too long. Keep the requirements and remove the rest.`;
  }
  return undefined;
}

/** Cuts a long quote at a word. What remains is still word for word from the resume. */
export function shortenQuote(quote: string): string {
  if (quote.length <= MAX_QUOTE_CHARS) return quote;
  const cut = quote.slice(0, MAX_QUOTE_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export type JdMatchResponse = { ok: true; result: JdMatchResult } | { ok: false; message: string };

/** Never throws. Returns undefined if the visitor cancelled. */
export async function requestJdMatch(
  jobDescription: string,
  signal: AbortSignal,
): Promise<JdMatchResponse | undefined> {
  try {
    const response = await fetch("/api/jd-match", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobDescription }),
      signal,
    });
    if (response.ok) return { ok: true, result: (await response.json()) as JdMatchResult };
    const message = apiErrorMessage(await response.text());
    return { ok: false, message: message ?? "The comparison failed. Please try again." };
  } catch (error) {
    if (signal.aborted) return undefined;
    const message =
      error instanceof TypeError ? NETWORK_ERROR : "The comparison failed. Please try again.";
    return { ok: false, message };
  }
}
