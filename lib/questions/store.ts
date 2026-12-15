import type { Redis } from "@upstash/redis";

import { questionEntrySchema, type QuestionEntry } from "./entry";
import { RETENTION_DAYS } from "./retention";

export interface QuestionStore {
  append(entry: QuestionEntry): Promise<void>;
  /** Everything still kept, oldest first. */
  readAll(now?: Date): Promise<QuestionEntry[]>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Far above the site's daily limit. Bounds the size if that limit is unavailable. */
const MAX_PER_DAY = 500;

/**
 * One Redis list per day that expires as a whole, so deletion needs no job of ours.
 * `environment` keeps local test questions out of the production log.
 */
export function createRedisQuestionStore(redis: Redis, environment: string): QuestionStore {
  const keyOf = (day: string) => `questions:${environment}:${day}`;
  return {
    async append(entry) {
      const day = entry.hour.slice(0, 10);
      const key = keyOf(day);
      // One transaction: a list must never exist without its expiry date.
      await redis
        .multi()
        .rpush(key, entry)
        .ltrim(key, -MAX_PER_DAY, -1)
        .expireat(key, (Date.parse(day) + RETENTION_DAYS * DAY_MS) / 1000)
        .exec();
    },
    async readAll(now = new Date()) {
      const pipeline = redis.pipeline();
      for (let age = RETENTION_DAYS; age >= 0; age--) {
        const day = new Date(now.getTime() - age * DAY_MS).toISOString().slice(0, 10);
        pipeline.lrange(keyOf(day), 0, -1);
      }
      const days = await pipeline.exec<unknown[][]>();
      return days.flat().flatMap((item) => questionEntrySchema.safeParse(item).data ?? []);
    },
  };
}
