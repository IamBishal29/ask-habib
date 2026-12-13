import type { UIMessage } from "ai";

import type { SectionKind } from "@/lib/knowledge";

export interface Citation {
  id: string;
  kind: SectionKind;
  title: string;
}

/** Sent once, after the answer text: what the server verified about the answer. */
export interface ChatResult {
  /** Cited sections that exist in the knowledge base, in order of first use. */
  citations: Citation[];
  checks: {
    /** Markers removed or corrected because they named a section that does not exist. */
    invalidCitations: number;
  };
}

/** Message type shared by the route and the chat UI; `result` arrives as `data-result`. */
export type ChatUIMessage = UIMessage<never, { result: ChatResult }>;

export type ChatErrorCode = "invalid_request" | "ai_busy" | "internal_error";

/** JSON body of every non-200 response. */
export interface ChatError {
  error: { code: ChatErrorCode; message: string; issues?: string[] };
}
