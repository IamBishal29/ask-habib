/**
 * pnpm questions                    -> what visitors asked; unanswered questions first
 * pnpm questions --all              -> also lists the answered ones
 * pnpm questions --env development  -> questions asked on your own machine
 */
import { parseArgs } from "node:util";

import { formatReport } from "@/lib/questions/report";
import { createRedisQuestionStore } from "@/lib/questions/store";
import { createRedis } from "@/lib/redis";

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // keys may also come from the environment
  }
  const { values } = parseArgs({
    options: {
      all: { type: "boolean", default: false },
      env: { type: "string", default: "production" },
    },
  });
  const client = createRedis();
  if (!client) throw new Error("The Upstash keys are not set. Add them to .env.local.");
  const entries = await createRedisQuestionStore(client.redis, values.env).readAll();
  console.log(`Question log (${values.env})\n${formatReport(entries, values.all)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
