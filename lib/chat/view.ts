import type { ChatResult, ChatUIMessage } from "./events";

/** What the UI shows for one answer, derived from the raw stream parts. */
export interface AnswerView {
  /** Markdown without citation markers. */
  text: string;
  /** The first answer was withdrawn and the new one is replacing it. */
  revised: boolean;
  /** Arrives last. Missing = still streaming, stopped or failed, so the answer is unchecked. */
  result?: ChatResult;
}

/** A message's current text: everything after the last `data-revision` part. */
export function messageText(message: ChatUIMessage): string {
  const revision = message.parts.findLastIndex((part) => part.type === "data-revision");
  return message.parts
    .slice(revision + 1)
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

/**
 * Hides `[section-id]` markers; Markdown links, `[text](url)`, stay. The server sends each
 * marker in one piece, so a half marker never appears.
 */
export function stripCitations(text: string): string {
  return text.replace(/[ \t]*\[[^[\]\n]*\](?!\()/g, "");
}

export function describeAnswer(message: ChatUIMessage): AnswerView {
  return {
    text: stripCitations(messageText(message)),
    revised: message.parts.some((part) => part.type === "data-revision"),
    result: message.parts.find((part) => part.type === "data-result")?.data,
  };
}
