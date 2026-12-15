import { z } from "zod";

import { asData } from "@/lib/guardrails/injection";
import { estimateTokens } from "@/lib/knowledge";

import { CHAT_LIMITS } from "./limits";

/**
 * Only `user` and `assistant` roles are accepted: instructions come from the server, so a
 * client cannot send its own `system` message.
 */
const messageSchema = z.discriminatedUnion("role", [
  z.strictObject({
    role: z.literal("user"),
    content: z.string().trim().min(1).max(CHAT_LIMITS.questionChars),
  }),
  z.strictObject({
    role: z.literal("assistant"),
    content: z.string().trim().min(1).max(CHAT_LIMITS.answerChars),
  }),
]);

export const chatRequestSchema = z.strictObject({
  messages: z
    .array(messageSchema)
    .min(1)
    .max(CHAT_LIMITS.messages)
    .refine((m) => m.at(-1)?.role === "user", "the last message must be from the user"),
});

export type ChatMessage = z.infer<typeof messageSchema>;

/** What the model receives: visitor text marked as data, so the server's own messages stand out. */
export function toModelMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) =>
    message.role === "user"
      ? { ...message, content: asData("user_message", message.content) }
      : message,
  );
}

/**
 * Keeps the newest messages that fit the history budget. The question itself always stays,
 * and the result starts with a user message.
 */
export function trimHistory(messages: ChatMessage[]): ChatMessage[] {
  const kept: ChatMessage[] = [];
  let tokens = 0;
  for (const message of messages.slice(-CHAT_LIMITS.historyMessages).reverse()) {
    tokens += estimateTokens(message.content);
    if (kept.length > 0 && tokens > CHAT_LIMITS.historyTokens) break;
    kept.unshift(message);
  }
  return kept.slice(kept.findIndex((m) => m.role === "user"));
}
