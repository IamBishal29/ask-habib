import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { KnowledgeBaseError, loadKnowledgeBase } from "./load";

const fixture = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const tempDirs: string[] = [];

/** Copies the valid fixture to a temp dir, applies one change, and returns the dir. */
async function brokenCopy(change: (dir: string) => Promise<void>): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "kb-"));
  tempDirs.push(dir);
  await cp(fixture, dir, { recursive: true });
  await change(dir);
  return dir;
}

async function replaceIn(dir: string, file: string, from: string, to: string) {
  const full = path.join(dir, file);
  const content = await readFile(full, "utf8");
  if (!content.includes(from)) throw new Error(`test setup: "${from}" not in ${file}`);
  await writeFile(full, content.replace(from, to));
}

async function issuesFor(dir: string): Promise<string[]> {
  const error = await loadKnowledgeBase(dir).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(KnowledgeBaseError);
  return (error as KnowledgeBaseError).issues;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe("loadKnowledgeBase", () => {
  it("loads a valid knowledge base and indexes every section by id", async () => {
    const kb = await loadKnowledgeBase(fixture);

    expect(kb.profile.displayName).toBe("Jane");
    expect(kb.experience).toHaveLength(2);
    expect(kb.experience[1]?.start).toBe("2018"); // unquoted YAML year coerced to string
    expect(kb.experience[1]?.highlights).toEqual([]); // default applied
    expect(kb.notes[0]?.body).toBe("The tracker uses an event log.");
    expect([...kb.sections.keys()]).toEqual([
      "profile",
      "contact",
      "exp-acme-2021",
      "exp-globex-2018",
      "proj-widget",
      "skill-backend",
      "edu-state-uni",
      "cert-az-204",
      "lang-english",
      "award-hackathon",
      "note-widget-deep-dive",
    ]);
    expect(kb.sections.get("exp-acme-2021")).toEqual({
      id: "exp-acme-2021",
      kind: "experience",
      title: "Senior Developer at Acme Corp",
    });
  });

  it("skips draft files", async () => {
    // The fixture contains an invalid experience.draft.yaml; loading still succeeds.
    await expect(loadKnowledgeBase(fixture)).resolves.toBeDefined();
  });

  it("rejects unknown fields such as salary", async () => {
    const dir = await brokenCopy((d) =>
      replaceIn(d, "experience.yaml", "  role: Developer\n", "  role: Developer\n  salary: 100\n"),
    );
    expect(await issuesFor(dir)).toEqual([
      expect.stringMatching(/^experience\.yaml \[1\] .*Unrecognized key.*salary/),
    ]);
  });

  it("rejects duplicate section ids across files", async () => {
    const dir = await brokenCopy((d) =>
      replaceIn(d, "projects.yaml", "id: proj-widget", "id: exp-acme-2021"),
    );
    // A project id cannot borrow another kind's prefix.
    expect(await issuesFor(dir)).toEqual([expect.stringContaining('must be "proj-" followed by')]);

    const dup = await brokenCopy((d) =>
      replaceIn(d, "experience.yaml", "id: exp-globex-2018", "id: exp-acme-2021"),
    );
    expect(await issuesFor(dup)).toEqual(['duplicate section id "exp-acme-2021"']);
  });

  it("rejects malformed ids", async () => {
    const dir = await brokenCopy((d) =>
      replaceIn(d, "skills.yaml", "id: skill-backend", "id: skill_Backend"),
    );
    expect(await issuesFor(dir)).toEqual([expect.stringContaining('must be "skill-" followed by')]);
  });

  it("reports bad dates and end before start", async () => {
    const dir = await brokenCopy(async (d) => {
      await replaceIn(d, "experience.yaml", "start: 2021-03", "start: March 2021");
      await replaceIn(d, "education.yaml", "end: 2016", "end: 2010");
    });
    const issues = await issuesFor(dir);
    // All problems are reported at once, in file order.
    expect(issues).toEqual([
      expect.stringMatching(/^education\.yaml \[0\] end: end must not be before start/),
      expect.stringMatching(/^experience\.yaml \[0\] start: must be "YYYY" or "YYYY-MM"/),
    ]);
  });

  it("reports missing required files and unknown file names", async () => {
    const dir = await brokenCopy(async (d) => {
      await rm(path.join(d, "skills.yaml"));
      await writeFile(path.join(d, "experiance.yaml"), "[]");
    });
    expect(await issuesFor(dir)).toEqual([
      expect.stringMatching(/^experiance\.yaml: unknown file/),
      "skills.yaml: required file is missing",
    ]);
  });

  it("reports YAML syntax errors with the file name", async () => {
    const dir = await brokenCopy((d) => writeFile(path.join(d, "languages.yaml"), "- id: [oops"));
    expect(await issuesFor(dir)).toEqual([expect.stringMatching(/^languages\.yaml: YAML error/)]);
  });

  it("validates note front matter and references", async () => {
    const dir = await brokenCopy((d) =>
      replaceIn(d, "notes/widget-deep-dive.md", "[proj-widget]", "[proj-missing]"),
    );
    expect(await issuesFor(dir)).toEqual([
      'notes: "note-widget-deep-dive" relatesTo unknown id "proj-missing"',
    ]);
  });
});
