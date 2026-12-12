import { readFile } from "node:fs/promises";
import path from "node:path";

import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";

/**
 * Lenient shape for the model's structured output. Gemini supports only a subset of JSON
 * Schema, so formats, patterns and strictness are left out here and enforced afterwards
 * by the real knowledge schemas (lib/knowledge/schema.ts).
 */
const str = z.string();
const opt = z.string().optional();
const strList = z.array(z.string()).optional();
const period = { start: str, end: str };

export const draftSchema = z.object({
  profile: z.object({
    id: z.literal("profile"),
    name: str,
    displayName: str,
    headline: str,
    summary: str,
    location: z.object({ city: str, country: str }),
  }),
  contact: z.object({
    id: z.literal("contact"),
    email: str,
    phone: opt,
    linkedin: opt,
    github: opt,
    website: opt,
  }),
  experience: z.array(
    z.object({
      id: str,
      company: str,
      role: str,
      location: opt,
      ...period,
      summary: opt,
      highlights: strList,
      tech: strList,
    }),
  ),
  projects: z.array(
    z.object({
      id: str,
      name: str,
      role: opt,
      period: opt,
      summary: str,
      highlights: strList,
      tech: strList,
      links: strList,
    }),
  ),
  skills: z.array(z.object({ id: str, category: str, items: z.array(str) })),
  education: z.array(
    z.object({ id: str, institution: str, degree: str, field: opt, ...period, notes: opt }),
  ),
  certifications: z.array(z.object({ id: str, name: str, issuer: str, date: opt, url: opt })),
  languages: z.array(z.object({ id: str, language: str, level: str })),
  awards: z.array(z.object({ id: str, title: str, issuer: opt, date: opt, description: opt })),
});

export type Draft = z.infer<typeof draftSchema>;

export interface SourceText {
  name: string;
  text: string;
}

const PROMPT_FILE = path.join(process.cwd(), "prompts", "ingest-structure.md");

/** Reads a prompt file and strips its version header. */
export async function loadPrompt(file = PROMPT_FILE): Promise<string> {
  const raw = await readFile(file, "utf8");
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
}

/** Asks the model to merge the redacted CV variants into one draft knowledge base. */
export async function structureKnowledge(
  sources: SourceText[],
  model: LanguageModel,
): Promise<Draft> {
  const prompt = sources.map((s) => `=== CV variant: ${s.name} ===\n${s.text}`).join("\n\n");
  const { output } = await generateText({
    model,
    system: await loadPrompt(),
    prompt,
    temperature: 0,
    maxOutputTokens: 16_000,
    output: Output.object({ schema: draftSchema }),
  });
  return output;
}
