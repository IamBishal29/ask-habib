import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { parse as parseYaml } from "yaml";
import type { z } from "zod";

import {
  knowledgeFiles,
  noteFrontMatterSchema,
  type Contact,
  type KnowledgeBase,
  type Note,
  type Profile,
  type Section,
  type SectionKind,
} from "./schema";

/** Thrown when the knowledge base is invalid; `issues` lists every problem found. */
export class KnowledgeBaseError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid knowledge base:\n- ${issues.join("\n- ")}`);
    this.name = "KnowledgeBaseError";
  }
}

type FileName = keyof typeof knowledgeFiles;
const DRAFT = /\.draft\./;
const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export const defaultKnowledgeDir = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "knowledge",
);

/**
 * Loads and validates the reviewed knowledge base. Draft files (`*.draft.*`) are skipped.
 * Collects all problems first, then throws one KnowledgeBaseError listing them.
 */
export async function loadKnowledgeBase(dir = defaultKnowledgeDir): Promise<KnowledgeBase> {
  const issues: string[] = [];
  const data = new Map<FileName, unknown>();

  const yamlFiles = (await readdir(/* turbopackIgnore: true */ dir)).filter(
    (f) => /\.ya?ml$/.test(f) && !DRAFT.test(f),
  );
  for (const file of yamlFiles) {
    if (!(file in knowledgeFiles)) {
      issues.push(
        `${file}: unknown file (expected one of ${Object.keys(knowledgeFiles).join(", ")})`,
      );
      continue;
    }
    const name = file as FileName;
    const parsed = await parseFile(dir, name, issues);
    if (parsed !== undefined) data.set(name, parsed);
  }
  for (const [name, spec] of Object.entries(knowledgeFiles)) {
    if (spec.required && !yamlFiles.includes(name))
      issues.push(`${name}: required file is missing`);
  }

  const notes = await loadNotes(path.join(dir, "notes"), issues);
  if (issues.length > 0) throw new KnowledgeBaseError(issues);

  const get = <T>(name: FileName, fallback: T) => (data.get(name) as T | undefined) ?? fallback;
  const kb: Omit<KnowledgeBase, "sections"> = {
    profile: data.get("profile.yaml") as Profile,
    contact: data.get("contact.yaml") as Contact,
    experience: get("experience.yaml", []),
    skills: get("skills.yaml", []),
    projects: get("projects.yaml", []),
    education: get("education.yaml", []),
    certifications: get("certifications.yaml", []),
    languages: get("languages.yaml", []),
    awards: get("awards.yaml", []),
    notes,
  };

  const sections = indexSections(kb, issues);
  if (issues.length > 0) throw new KnowledgeBaseError(issues);
  return { ...kb, sections };
}

async function parseFile(dir: string, name: FileName, issues: string[]): Promise<unknown> {
  const spec = knowledgeFiles[name];
  let raw: unknown;
  try {
    raw = parseYaml(await readFile(path.join(/* turbopackIgnore: true */ dir, name), "utf8"));
  } catch (error) {
    issues.push(`${name}: YAML error: ${(error as Error).message.split("\n")[0]}`);
    return undefined;
  }
  if (spec.list && !Array.isArray(raw)) {
    issues.push(`${name}: expected a YAML list of entries`);
    return undefined;
  }
  const schema: z.ZodType = spec.schema;
  if (!spec.list) return validate(schema, raw, name, issues);
  const entries = (raw as unknown[]).map((entry, i) =>
    validate(schema, entry, `${name} [${i}]`, issues),
  );
  return entries.every((e) => e !== undefined) ? entries : undefined;
}

function validate(schema: z.ZodType, value: unknown, where: string, issues: string[]): unknown {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    const field = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    issues.push(`${where} ${field}: ${issue.message}`);
  }
  return undefined;
}

async function loadNotes(notesDir: string, issues: string[]): Promise<Note[]> {
  let files: string[];
  try {
    files = (await readdir(/* turbopackIgnore: true */ notesDir))
      .filter((f) => f.endsWith(".md") && !DRAFT.test(f))
      .sort();
  } catch {
    return []; // notes/ is optional
  }
  const notes: Note[] = [];
  for (const file of files) {
    const where = `notes/${file}`;
    const match = FRONT_MATTER.exec(
      await readFile(path.join(/* turbopackIgnore: true */ notesDir, file), "utf8"),
    );
    if (!match) {
      issues.push(`${where}: missing front matter (--- id, title ---)`);
      continue;
    }
    let frontMatter: unknown;
    try {
      frontMatter = parseYaml(match[1] ?? "");
    } catch (error) {
      issues.push(
        `${where}: YAML error in front matter: ${(error as Error).message.split("\n")[0]}`,
      );
      continue;
    }
    const meta = validate(noteFrontMatterSchema, frontMatter, where, issues) as
      Omit<Note, "body"> | undefined;
    const body = (match[2] ?? "").trim();
    if (!body) issues.push(`${where}: body must not be empty`);
    if (meta && body) notes.push({ ...meta, body });
  }
  return notes;
}

function indexSections(kb: Omit<KnowledgeBase, "sections">, issues: string[]) {
  const all: Section[] = [
    { id: kb.profile.id, kind: "profile", title: kb.profile.name },
    { id: kb.contact.id, kind: "contact", title: "Contact" },
    ...kb.experience.map((e) => s(e.id, "experience", `${e.role} at ${e.company}`)),
    ...kb.projects.map((p) => s(p.id, "project", p.name)),
    ...kb.skills.map((g) => s(g.id, "skill", g.category)),
    ...kb.education.map((e) => s(e.id, "education", `${e.degree}, ${e.institution}`)),
    ...kb.certifications.map((c) => s(c.id, "certification", c.name)),
    ...kb.languages.map((l) => s(l.id, "language", l.language)),
    ...kb.awards.map((a) => s(a.id, "award", a.title)),
    ...kb.notes.map((n) => s(n.id, "note", n.title)),
  ];
  const sections = new Map<string, Section>();
  for (const section of all) {
    if (sections.has(section.id)) issues.push(`duplicate section id "${section.id}"`);
    else sections.set(section.id, section);
  }
  for (const note of kb.notes) {
    for (const ref of note.relatesTo) {
      if (!sections.has(ref)) issues.push(`notes: "${note.id}" relatesTo unknown id "${ref}"`);
    }
  }
  return sections;
}

function s(id: string, kind: SectionKind, title: string): Section {
  return { id, kind, title };
}
