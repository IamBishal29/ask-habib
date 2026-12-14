import { DefaultChatTransport } from "ai";

import type { ChatUIMessage } from "./events";
import { CHAT_LIMITS } from "./limits";
import type { ChatMessage } from "./request";
import { messageText } from "./view";

/**
 * The request body for `/api/chat`. Sends the text the visitor saw, so a withdrawn answer
 * does not come back as history, and skips answers stopped before the first word, which the
 * server would reject as empty.
 */
export function toRequestMessages(messages: ChatUIMessage[]): ChatMessage[] {
  return messages
    .flatMap((message): ChatMessage[] => {
      const content = messageText(message).trim();
      if (!content || message.role === "system") return [];
      return message.role === "user"
        ? [{ role: "user", content }]
        : [{ role: "assistant", content: content.slice(0, CHAT_LIMITS.answerChars) }];
    })
    .slice(-CHAT_LIMITS.historyMessages);
}

export function createChatTransport() {
  return new DefaultChatTransport<ChatUIMessage>({
    api: "/api/chat",
    prepareSendMessagesRequest: ({ messages }) => ({
      body: { messages: toRequestMessages(messages) },
    }),
  });
}

/**
 * Text that is safe to show for a failed request. Only our own JSON errors are shown as
 * written; anything else (an HTML error page, SDK internals) gets a generic message.
 */
export function describeError(error: Error): string {
  if (error instanceof TypeError) {
    return "Could not reach the server. Please check your connection and try again.";
  }
  return apiErrorMessage(error.message) ?? "The answer was interrupted. Please try again.";
}

/** The SDK puts the response body of a non-200 response in `error.message`. */
function apiErrorMessage(body: string): string | undefined {
  try {
    const json = JSON.parse(body) as { error?: { message?: unknown } } | null;
    const message = json?.error?.message;
    return typeof message === "string" ? message : undefined;
  } catch {
    return undefined;
  }
}
