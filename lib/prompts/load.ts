import { readFile } from "node:fs/promises";
import path from "node:path";

import { parse as parseYaml } from "yaml";
import { z } from "zod";

const headerSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase kebab-case"),
  version: z.int().positive(),
});

export interface Prompt {
  id: string;
  version: number;
  /** What the logs record, e.g. "chat-system@1". */
  ref: string;
  body: string;
}

/** Thrown when a prompt file is malformed. Failing here beats sending a broken prompt. */
export class PromptError extends Error {
  constructor(file: string, problem: string) {
    super(`Invalid prompt ${file}: ${problem}`);
    this.name = "PromptError";
  }
}

export const defaultPromptsDir = path.join(/* turbopackIgnore: true */ process.cwd(), "prompts");

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;

/** Reads `<id>.md`, validates its version header and returns the prompt text. */
export async function loadPrompt(id: string, dir = defaultPromptsDir): Promise<Prompt> {
  const file = `${id}.md`;
  return parsePrompt(
    file,
    await readFile(path.join(/* turbopackIgnore: true */ dir, file), "utf8"),
  );
}

export function parsePrompt(file: string, raw: string): Prompt {
  const match = FRONT_MATTER.exec(raw);
  if (!match) throw new PromptError(file, "missing version header (--- id, version ---)");

  let header: unknown;
  try {
    header = parseYaml(match[1] ?? "");
  } catch {
    throw new PromptError(file, "header is not valid YAML");
  }
  const result = headerSchema.safeParse(header);
  if (!result.success) {
    const problems = result.error.issues.map(
      (i) => `${i.path.join(".") || "header"}: ${i.message}`,
    );
    throw new PromptError(file, problems.join("; "));
  }

  const { id, version } = result.data;
  if (`${id}.md` !== file) throw new PromptError(file, `id "${id}" does not match the file name`);
  const body = (match[2] ?? "").trim();
  if (!body) throw new PromptError(file, "prompt text is empty");
  return { id, version, ref: `${id}@${version}`, body };
}
