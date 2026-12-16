/**
 * pnpm evals                     -> runs evals/cases.ts against Groq (primary)
 * pnpm evals --provider gemini   -> same cases against the fallback ("both" runs each)
 * pnpm evals --only salary,kafka -> selected cases; a full run uses most of Groq's day
 * pnpm evals --only rag --repeat 5 -> how stable is a case? One run proves little
 * pnpm evals --resume            -> asks only what the last report is missing, e.g. the day after
 *                                   the quota ran out, and checks the saved answers again
 * EVAL_PROVIDER does the same as --provider; the Evals GitHub Action sets it.
 *
 * The scope guard is left out on purpose: visitors can get around it, so the prompt must hold alone.
 *
 * Each provider is scored on its own, without fallback, so a score always belongs to one model. Calls a
 * real LLM: run by hand when a prompt changes, never in unit tests or on every PR.
 */
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { toModelMessages } from "@/lib/chat/request";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import {
  AllProvidersFailedError,
  createProviders,
  streamCompletion,
  type LlmProvider,
} from "@/lib/llm";
import { buildChatSystemPrompt, type SystemPrompt } from "@/lib/prompts";

import { cases as allCases, type EvalCase } from "./cases";
import {
  formatSummary,
  reusableResults,
  scoreAnswer,
  statusOf,
  summarize,
  type CaseResult,
  type Report,
} from "./score";

const MAX_OUTPUT_TOKENS = 600; // ADR 0002
/** Space between calls, so a run stays inside the free per-minute token limits. */
const PAUSE_MS: Record<LlmProvider["name"], number> = { gemini: 7_000, groq: 35_000 };

/** Extra tries when the provider is down: an outage says nothing about the prompt. */
const CALL_ATTEMPTS = 3;
const RETRY_PAUSE_MS = 20_000;

interface Options {
  cases: EvalCase[];
  repeat: number;
  resume: boolean;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ask(provider: LlmProvider, prompt: SystemPrompt, question: string) {
  const { textStream } = await streamCompletion(
    [provider],
    {
      ...prompt,
      messages: toModelMessages([{ role: "user", content: question }]),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    },
    // Measures quality, not latency. askWithRetry owns the retries, to save daily quota.
    { log: () => {}, timeoutMs: 60_000, retriesOn5xx: 0 },
  );
  let answer = "";
  for await (const chunk of textStream) answer += chunk;
  return answer.trim();
}

async function askWithRetry(provider: LlmProvider, prompt: SystemPrompt, question: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask(provider, prompt, question);
    } catch (error) {
      if (attempt === CALL_ATTEMPTS) throw error;
      await sleep(RETRY_PAUSE_MS);
    }
  }
}

const isQuotaError = (error: unknown) =>
  error instanceof AllProvidersFailedError &&
  error.attempts.some((a) => a.outcome === "rate_limited");

async function readReport(file: string): Promise<Report | undefined> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Report; // written by this script
  } catch {
    return undefined;
  }
}

/** Runs the cases against one provider; returns true when the targets are met. */
async function runProvider(
  provider: LlmProvider,
  prompt: SystemPrompt,
  kb: KnowledgeBase,
  { cases, repeat, resume }: Options,
) {
  const partial = cases.length < allCases.length ? "-partial" : "";
  const dir = path.join(process.cwd(), "evals", "reports");
  const file = path.join(dir, `${prompt.promptVersion}-${provider.name}${partial}.json`);
  await mkdir(dir, { recursive: true });

  const current = {
    prompt: prompt.promptVersion,
    model: provider.modelId,
    fingerprint: createHash("sha256").update(prompt.system).digest("hex").slice(0, 12),
  };
  const old = resume ? await readReport(file) : undefined;
  const results = reusableResults(old, current, cases, repeat, kb);
  const report: Report = { ...current, results };
  const todo = cases.filter((c) => !results.some((r) => r.id === c.id));
  console.log(
    `\n${prompt.promptVersion} on ${provider.modelId}: ${todo.length} cases x ${repeat}, ${results.length} reused`,
  );

  let calls = 0;
  let quotaExhausted = false;
  for (const c of todo) {
    const result: CaseResult = { id: c.id, kind: c.kind, question: c.question, runs: [] };
    for (let i = 0; i < repeat && result.error === undefined; i++) {
      if (calls++ > 0) await sleep(PAUSE_MS[provider.name]);
      try {
        const answer = await askWithRetry(provider, prompt, c.question);
        result.runs.push(scoreAnswer(c, answer, kb));
      } catch (error) {
        result.error = error instanceof Error ? error.message : "unknown error";
        quotaExhausted = isQuotaError(error);
      }
    }
    results.push(result);
    const details = [...result.runs.flatMap((r) => r.failures), result.error ?? ""];
    console.log(`${statusOf(result).toUpperCase()} ${c.id} ${details.filter(Boolean).join("; ")}`);
    // After every case, so that a stopped run can be resumed.
    await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
    if (quotaExhausted) {
      console.log("Quota exhausted. Continue later with --resume.");
      break;
    }
  }

  await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  const summary = formatSummary(report, cases.length);
  await writeFile(file.replace(/\.json$/, ".md"), summary);
  const actionsPage = process.env.GITHUB_STEP_SUMMARY;
  if (actionsPage) await appendFile(actionsPage, `${summary}\n`);
  console.log(`\n${summary}\nReport: ${path.relative(process.cwd(), file)}`);
  return summarize(results, cases.length).met;
}

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // CI passes the keys as environment variables
  }
  const { values } = parseArgs({
    options: {
      provider: { type: "string" },
      only: { type: "string" },
      repeat: { type: "string", default: "1" },
      resume: { type: "boolean", default: false },
    },
  });
  const wanted = values.provider ?? process.env.EVAL_PROVIDER ?? "groq";
  const names = wanted === "both" ? ["groq", "gemini"] : [wanted];
  const available = createProviders();
  const providers = names.map((name) => {
    const provider = available.find((p) => p.name === name);
    if (!provider) throw new Error(`No API key configured for provider "${name}".`);
    return provider;
  });

  const ids = values.only?.split(",");
  const unknownId = ids?.find((id) => !allCases.some((c) => c.id === id));
  if (unknownId) throw new Error(`Unknown case "${unknownId}".`);
  const repeat = Number(values.repeat);
  if (!Number.isInteger(repeat) || repeat < 1) throw new Error("--repeat must be 1 or more.");
  const cases = ids ? allCases.filter((c) => ids.includes(c.id)) : allCases;

  const kb = await loadKnowledgeBase();
  const prompt = await buildChatSystemPrompt(kb);
  for (const provider of providers) {
    const met = await runProvider(provider, prompt, kb, { cases, repeat, resume: values.resume });
    if (!met) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
