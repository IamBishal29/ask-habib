import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import type { LanguageModel } from "ai";
import { stringify } from "yaml";

import { checkBudget, estimateTokens, type BudgetStatus } from "@/lib/knowledge/budget";
import { KnowledgeBaseError, loadKnowledgeBase } from "@/lib/knowledge/load";
import { renderKnowledgeContext } from "@/lib/knowledge/render";

import { extractPdf } from "./extract";
import { redact, type RedactionCategory } from "./redact";
import { structureKnowledge, type Draft } from "./structure";

export interface SourceReport {
  name: string;
  pages: number;
  characters: number;
  redacted: Record<RedactionCategory, number>;
}

export interface IngestResult {
  sources: SourceReport[];
  /** Estimated tokens of the redacted text sent to the model. */
  inputTokens: number;
  /** Draft files written (empty on a dry run). */
  written: string[];
  /** Schema problems in the drafts, for Syed to fix during review. */
  issues: string[];
  /** Budget check of the rendered drafts, when they validate. */
  budget?: { tokens: number; status: BudgetStatus };
}

export interface IngestOptions {
  sourceDir: string;
  outDir: string;
  /** Required unless dryRun: the model that structures the text. */
  model?: LanguageModel;
  dryRun?: boolean;
}

/**
 * Offline pipeline: PDFs -> text -> local redaction -> model structuring -> *.draft.yaml.
 * Only redacted text ever reaches the model. Reports never contain CV text.
 */
export async function runIngest(options: IngestOptions): Promise<IngestResult> {
  const files = (await readdir(options.sourceDir)).filter((f) => /\.pdf$/i.test(f)).sort();
  if (files.length === 0) throw new Error(`No PDF files in ${options.sourceDir}`);

  const sources: SourceReport[] = [];
  const texts: { name: string; text: string }[] = [];
  for (const file of files) {
    const doc = await extractPdf(file, await readFile(path.join(options.sourceDir, file)));
    const { text, report } = redact(doc.text);
    const name = path.basename(file, path.extname(file));
    sources.push({ name, pages: doc.pages, characters: text.length, redacted: report });
    texts.push({ name, text });
  }
  const inputTokens = estimateTokens(texts.map((t) => t.text).join("\n"));
  const result: IngestResult = { sources, inputTokens, written: [], issues: [] };
  if (options.dryRun) return result;
  if (!options.model) throw new Error("A model is required unless dryRun is set");

  const draft = await structureKnowledge(texts, options.model);
  result.written = await writeDrafts(draft, options.outDir);
  Object.assign(result, await checkDraft(draft));
  return result;
}

const FILES: Record<keyof Draft, string> = {
  profile: "profile",
  contact: "contact",
  experience: "experience",
  skills: "skills",
  projects: "projects",
  education: "education",
  certifications: "certifications",
  languages: "languages",
  awards: "awards",
};

function toYaml(value: unknown): string {
  // JSON round-trip drops undefined fields so the YAML stays clean.
  return stringify(JSON.parse(JSON.stringify(value)), { lineWidth: 100 });
}

async function writeDrafts(draft: Draft, outDir: string): Promise<string[]> {
  const written: string[] = [];
  for (const [key, base] of Object.entries(FILES) as [keyof Draft, string][]) {
    const value = draft[key];
    if (Array.isArray(value) && value.length === 0) continue;
    const file = `${base}.draft.yaml`;
    await writeFile(path.join(outDir, file), toYaml(value));
    written.push(file);
  }
  return written;
}

/** Validates the draft with the real loader (in a temp dir) and measures its token size. */
async function checkDraft(draft: Draft): Promise<Pick<IngestResult, "issues" | "budget">> {
  const dir = await mkdtemp(path.join(tmpdir(), "kb-draft-"));
  try {
    for (const [key, base] of Object.entries(FILES) as [keyof Draft, string][]) {
      await writeFile(path.join(dir, `${base}.yaml`), toYaml(draft[key]));
    }
    const tokens = estimateTokens(renderKnowledgeContext(await loadKnowledgeBase(dir)));
    return { issues: [], budget: { tokens, status: checkBudget(tokens) } };
  } catch (error) {
    if (error instanceof KnowledgeBaseError) return { issues: error.issues };
    throw error;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
