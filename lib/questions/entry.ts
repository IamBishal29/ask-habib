import { z } from "zod";

import type { OutOfScopeTopic } from "@/lib/guardrails/scope";
import type { ProviderName } from "@/lib/llm";

import { maskQuestion } from "./mask";

export const OUTCOMES = ["answered", "unknown", "unverified", "out_of_scope", "failed"] as const;

/** Everything we keep about a question. There is no field for an IP, a visitor or an answer. */
export const questionEntrySchema = z.object({
  /** Rounded to the hour: enough for trends, too coarse to match with other logs. */
  hour: z.string(),
  outcome: z.enum(OUTCOMES),
  /** Masked text. Missing if the question was about salary, identity or private life. */
  question: z.string().optional(),
  topic: z.string().optional(),
  /** Missing if no model answered. */
  provider: z.string().optional(),
});
export type QuestionEntry = z.infer<typeof questionEntrySchema>;

export interface AskedQuestion {
  /** As typed. Only `toEntry` reads it. */
  question: string;
  outcome: QuestionEntry["outcome"];
  topic?: OutOfScopeTopic;
  provider?: ProviderName;
}

export function toEntry({ question, outcome, topic, provider }: AskedQuestion, now: Date) {
  const isPrivate = topic !== undefined && topic !== "off_topic";
  const masked = isPrivate ? undefined : maskQuestion(question);
  const entry: QuestionEntry = {
    hour: `${now.toISOString().slice(0, 13)}:00Z`,
    outcome,
    ...(masked && { question: masked }),
    ...(topic && { topic }),
    ...(provider && { provider }),
  };
  return entry;
}
