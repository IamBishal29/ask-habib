/**
 * Requests per sliding 24 hours (ADR 0007). `site` follows Groq's free tier: about 60 chat
 * answers a day, and a separate quota for the JD match model.
 */
export const RATE_LIMITS = {
  chat: { visitor: 15, site: 60 },
  "jd-match": { visitor: 5, site: 30 },
} as const;

export type LimitedRoute = keyof typeof RATE_LIMITS;
