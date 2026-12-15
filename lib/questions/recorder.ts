import { after } from "next/server";

import { createRedis } from "@/lib/redis";

import { toEntry, type AskedQuestion } from "./entry";
import { createRedisQuestionStore, type QuestionStore } from "./store";

/** Returns at once and never throws: the log must not delay or break an answer. */
export type QuestionRecorder = (asked: AskedQuestion) => void;

interface RecorderOptions {
  store: () => Pick<QuestionStore, "append"> | undefined;
  /** Runs the task once the response is finished. */
  schedule?: (task: () => Promise<void>) => void;
  now?: () => Date;
}

export function createQuestionRecorder({
  store,
  schedule = after,
  now = () => new Date(),
}: RecorderOptions): QuestionRecorder {
  // Name only: the message could contain the question.
  const report = (error: unknown) =>
    console.error(`question_log_error ${error instanceof Error ? error.name : "unknown"}`);

  return (asked) => {
    try {
      const target = store();
      if (!target) return;
      const entry = toEntry(asked, now());
      schedule(() => target.append(entry).catch(report));
    } catch (error) {
      report(error);
    }
  };
}

let cached: { store?: QuestionStore } | undefined;

/** The store for this deployment, created at the first question; undefined without keys. */
function defaultStore(): QuestionStore | undefined {
  if (!cached) {
    const client = createRedis();
    const environment = process.env.VERCEL_ENV ?? "development";
    cached = { store: client && createRedisQuestionStore(client.redis, environment) };
  }
  return cached.store;
}

export const recordQuestion = createQuestionRecorder({ store: defaultStore });
