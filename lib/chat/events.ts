import type { UIMessage } from "ai";

import type { RefusalReason } from "@/lib/guardrails/refusal";
import type { SectionKind } from "@/lib/knowledge";

import type { PublicContact } from "./contact";

export interface Citation {
  id: string;
  kind: SectionKind;
  title: string;
}

/** What to offer when the bot cannot answer. Facts come from the knowledge base, not the model. */
export interface Refusal {
  reason: RefusalReason;
  contact: PublicContact;
  cvUrl: string;
}

/** Sent once, after the final answer text: what the server verified about that answer. */
export interface ChatResult {
  /** Cited sections that exist in the knowledge base, in order of first use. */
  citations: Citation[];
  checks: {
    /** Markers removed or corrected because they named a section that does not exist. */
    invalidCitations: number;
    /** Figures not found in the knowledge base, e.g. "10 years". Empty = all verified. */
    unverifiedNumbers: string[];
  };
  /** Show this next to the answer. Set when unverified figures remain after the retry. */
  caveat?: string;
  /** Set when the answer is a refusal: show the contact details and the CV link. */
  refusal?: Refusal;
}

/**
 * The text so far is withdrawn and a new answer follows as a new text part. The UI must show
 * only the text after the last `data-revision` part.
 */
export interface ChatRevision {
  reason: "unverified_numbers";
}

/** Message type shared by the route and the chat UI; data arrives as `data-<name>` parts. */
export type ChatUIMessage = UIMessage<never, { result: ChatResult; revision: ChatRevision }>;

export type ChatErrorCode = "invalid_request" | "ai_busy" | "internal_error";

/** JSON body of every non-200 response. */
export interface ChatError {
  error: { code: ChatErrorCode; message: string; issues?: string[] };
}
