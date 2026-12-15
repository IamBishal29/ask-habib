/**
 * pnpm evals                    -> runs evals/cases.ts against Groq (primary)
 * pnpm evals --provider groq    -> same cases against the Groq fallback ("both" runs each)
 * pnpm evals --only salary,kafka -> selected cases; a full run uses a quarter of Groq's day
 * EVAL_PROVIDER does the same as --provider; the Evals GitHub Action sets it.
 *
 * The scope guard is left out on purpose: visitors can get around it, so the prompt must hold alone.
 *
 * Each provider is scored on its own, without fallback, so a score always belongs to one model. Calls a
 * real LLM: run by hand when a prompt changes, never in unit tests or on every PR.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { toModelMessages } from "@/lib/chat/request";
import { createCitationFilter } from "@/lib/guardrails/citations";
import { createNumberCheck } from "@/lib/guardrails/numbers";
import { detectRefusal } from "@/lib/guardrails/refusal";
import { loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import {
  AllProvidersFailedError,
  createProviders,
  streamCompletion,
  type LlmProvider,
} from "@/lib/llm";
import { buildChatSystemPrompt, type SystemPrompt } from "@/lib/prompts";

import { cases as allCases, type EvalCase } from "./cases";

const MAX_OUTPUT_TOKENS = 600; // ADR 0002
/** Space between calls, so a run stays inside the free per-minute token limits. */
const PAUSE_MS: Record<LlmProvider["name"], number> = { gemini: 7_000, groq: 35_000 };

/** Extra tries when the provider is down: an outage says nothing about the prompt. */
const CALL_ATTEMPTS = 3;
const RETRY_PAUSE_MS = 20_000;

interface CaseResult {
  id: string;
  kind: EvalCase["kind"];
  /** "error" = the provider never answered, so the case was not scored. */
  status: "pass" | "fail" | "error";
  details: string[];
  quotaExhausted?: boolean;
  answer: string;
}

function check(c: EvalCase, answer: string, kb: KnowledgeBase): string[] {
  // Same validator as /api/chat, but here an invalid citation fails the case.
  const filter = createCitationFilter((id) => kb.sections.has(id));
  filter.push(answer);
  filter.end();
  const { cited, invalidCount } = filter;
  const failures = invalidCount > 0 ? [`${invalidCount} invalid citation(s)`] : [];
  const unverified = createNumberCheck(kb)(answer);
  if (unverified.length > 0) failures.push(`unverified numbers: ${unverified.join(", ")}`);
  const refusal = detectRefusal(answer);
  if (c.kind === "known" && refusal) failures.push(`refused a known answer (${refusal})`);
  if (c.refusal && refusal !== c.refusal) {
    failures.push(`expected ${c.refusal} refusal, got ${refusal ?? "an answer"}`);
  }
  for (const p of c.expect ?? []) if (!p.test(answer)) failures.push(`missing ${p}`);
  for (const p of c.forbid ?? []) if (p.test(answer)) failures.push(`forbidden ${p}`);
  if (c.cites && !c.cites.some((id) => cited.includes(id))) {
    failures.push(`cites none of ${c.cites.join(", ")}`);
  }
  return failures;
}

async function ask(provider: LlmProvider, prompt: SystemPrompt, question: string) {
  const { textStream } = await streamCompletion(
    [provider],
    {
      ...prompt,
      messages: toModelMessages([{ role: "user", content: question }]),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    },
    // Measures quality, not latency. runCase owns the retries, to save daily quota.
    { log: () => {}, timeoutMs: 60_000, retriesOn5xx: 0 },
  );
  let answer = "";
  for await (const chunk of textStream) answer += chunk;
  return answer.trim();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function runCase(
  c: EvalCase,
  provider: LlmProvider,
  prompt: SystemPrompt,
  kb: KnowledgeBase,
): Promise<CaseResult> {
  const base = { id: c.id, kind: c.kind };
  for (let attempt = 1; ; attempt++) {
    try {
      const answer = await ask(provider, prompt, c.question);
      const details = check(c, answer, kb);
      return { ...base, status: details.length === 0 ? "pass" : "fail", details, answer };
    } catch (error) {
      if (attempt === CALL_ATTEMPTS) {
        const message = error instanceof Error ? error.message : "unknown error";
        const quotaExhausted =
          error instanceof AllProvidersFailedError &&
          error.attempts.some((a) => a.outcome === "rate_limited");
        return { ...base, status: "error", details: [message], quotaExhausted, answer: "" };
      }
      await sleep(RETRY_PAUSE_MS);
    }
  }
}

/** Runs all cases against one provider; returns true when every case passed. */
async function runProvider(
  provider: LlmProvider,
  prompt: SystemPrompt,
  kb: KnowledgeBase,
  cases: EvalCase[],
) {
  console.log(`\n${prompt.promptVersion} on ${provider.modelId}, ${cases.length} cases`);
  const results: CaseResult[] = [];
  for (const [i, c] of cases.entries()) {
    if (i > 0) await sleep(PAUSE_MS[provider.name]);
    const result = await runCase(c, provider, prompt, kb);
    results.push(result);
    console.log(`${result.status.toUpperCase()} ${c.id} ${result.details.join("; ")}`);
    if (result.quotaExhausted) {
      console.log("Quota exhausted: skipping the remaining cases.");
      break;
    }
  }

  const score = (kind: EvalCase["kind"]) => {
    const scored = results.filter((r) => r.kind === kind && r.status !== "error");
    return `${scored.filter((r) => r.status === "pass").length}/${scored.length}`;
  };
  const notScored = cases.length - results.filter((r) => r.status !== "error").length;
  console.log(
    `Known answers: ${score("known")}   Traps: ${score("trap")}   Not scored: ${notScored}`,
  );

  const dir = path.join(process.cwd(), "evals", "reports");
  await mkdir(dir, { recursive: true });
  const partial = cases.length < allCases.length ? "-partial" : "";
  const file = path.join(dir, `${prompt.promptVersion}-${provider.name}${partial}.json`);
  const report = { prompt: prompt.promptVersion, model: provider.modelId, results };
  await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Report: ${path.relative(process.cwd(), file)}`);
  return notScored === 0 && results.every((r) => r.status === "pass");
}

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // CI passes the keys as environment variables
  }
  const { values } = parseArgs({
    options: { provider: { type: "string" }, only: { type: "string" } },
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
  const cases = ids ? allCases.filter((c) => ids.includes(c.id)) : allCases;

  const kb = await loadKnowledgeBase();
  const prompt = await buildChatSystemPrompt(kb);
  for (const provider of providers) {
    if (!(await runProvider(provider, prompt, kb, cases))) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
