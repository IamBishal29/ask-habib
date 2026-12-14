/** Limits from ADR 0002: last 6 turns, about 1,500 tokens of conversation. */
export const CHAT_LIMITS = {
  questionChars: 2_000,
  answerChars: 8_000,
  messages: 50,
  historyMessages: 12,
  historyTokens: 1_500,
} as const;
