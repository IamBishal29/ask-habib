/**
 * pnpm ingest            -> knowledge/source/*.pdf -> knowledge/*.draft.yaml (uses Gemini)
 * pnpm ingest --dry-run  -> extract + redact only; prints counts, calls no model
 *
 * Prints counts and token estimates only, never CV text.
 */
import path from "node:path";

import { createGoogleGenerativeAI } from "@ai-sdk/google";

import { runIngest } from "@/lib/ingest/ingest";
import { KNOWLEDGE_TOKEN_BUDGET } from "@/lib/knowledge/budget";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // no .env.local: fine for --dry-run
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!dryRun && !apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Add it to .env.local, or use --dry-run.");
  }
  const modelId = process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;
  const model = apiKey ? createGoogleGenerativeAI({ apiKey })(modelId) : undefined;

  const root = process.cwd();
  const result = await runIngest({
    sourceDir: path.join(root, "knowledge", "source"),
    outDir: path.join(root, "knowledge"),
    model,
    dryRun,
  });

  console.log("Sources (text never printed):");
  console.table(
    result.sources.map((s) => ({
      file: s.name,
      pages: s.pages,
      characters: s.characters,
      "national ID": s.redacted.nationalId,
      salary: s.redacted.salary,
      personal: s.redacted.personal,
    })),
  );
  console.log(`Redacted text sent to the model: ~${result.inputTokens} tokens`);
  if (dryRun) return console.log("Dry run: no model called, nothing written.");

  console.log(`Model: ${modelId}`);
  console.log(`Wrote: ${result.written.map((f) => `knowledge/${f}`).join(", ")}`);
  if (result.budget) {
    const { tokens, status } = result.budget;
    console.log(`Draft size: ~${tokens} tokens (${status}; max ${KNOWLEDGE_TOKEN_BUDGET.max})`);
  }
  if (result.issues.length > 0) {
    console.log(`\nSchema issues to fix during review (${result.issues.length}):`);
    for (const issue of result.issues) console.log(`- ${issue}`);
  }
  console.log("\nNext: review each *.draft.yaml, then rename it to *.yaml (issue #6).");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
