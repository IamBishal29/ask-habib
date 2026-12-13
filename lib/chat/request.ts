import { z } from "zod";

import { estimateTokens } from "@/lib/knowledge";

/** Limits from ADR 0002: last 6 turns, about 1,500 tokens of conversation. */
export const CHAT_LIMITS = {
  questionChars: 2_000,
  answerChars: 8_000,
  messages: 50,
  historyMessages: 12,
  historyTokens: 1_500,
} as const;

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
