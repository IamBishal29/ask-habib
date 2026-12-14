import type { Citation } from "@/lib/chat/events";

/** Shared with the browser. 6,000 characters is about the 1,500 tokens ADR 0002 leaves. */
export const JD_LIMITS = { minChars: 50, maxChars: 6_000, requirements: 15 } as const;

/** A line of the knowledge base that supports a requirement, checked by the server. */
export interface Evidence {
  sectionId: string;
  /** Exact words from that section. */
  quote: string;
}

/** Body of a 200 response from `/api/jd-match`. All lists are empty if it found no requirements. */
export interface JdMatchResult {
  matches: { requirement: string; evidence: Evidence[] }[];
  /** The model saw a match, but the server could not find its evidence. Not a claim. */
  notEvidenced: { requirement: string }[];
  /** Not in the knowledge base. It does not mean Habib lacks it. */
  gaps: { requirement: string }[];
  /** Every section used as evidence, in order of first use. */
  citations: Citation[];
}
