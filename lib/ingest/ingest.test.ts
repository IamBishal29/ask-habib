import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it } from "vitest";

import { runIngest } from "./ingest";
import type { Draft } from "./structure";

/** Builds a minimal one-page PDF with one text line per entry (synthetic data only). */
function makePdf(lines: string[]): Uint8Array {
  const escape = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = `BT /F1 12 Tf 72 720 Td 14 TL ${lines.map((l) => `(${escape(l)}) '`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

const draft: Draft = {
  profile: {
    id: "profile",
    name: "Jane Doe",
    displayName: "Jane",
    headline: "Developer",
    summary: "Fictional.",
    location: { city: "Springfield", country: "Freedonia" },
  },
  contact: { id: "contact", email: "jane@example.com" },
  experience: [
    { id: "exp-acme-2021", company: "Acme", role: "Developer", start: "2021", end: "present" },
  ],
  projects: [],
  skills: [{ id: "skill-backend", category: "Backend", items: ["C#"] }],
  education: [],
  certifications: [],
  languages: [],
  awards: [],
};

function fakeModel(output: unknown) {
  const prompts: string[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: async (options) => {
      prompts.push(JSON.stringify(options.prompt));
      return {
        content: [{ type: "text", text: JSON.stringify(output) }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 10, text: 10, reasoning: undefined },
        },
        warnings: [],
      };
    },
  });
  return { model, prompts };
}

const dirs: string[] = [];
async function setup() {
  const root = await mkdtemp(path.join(tmpdir(), "ingest-"));
  dirs.push(root);
  await writeFile(
    path.join(root, "cv.pdf"),
    makePdf(["Jane Doe", "NID: 1234567890", "Senior Developer at Acme"]),
  );
  return root;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe("runIngest", () => {
  it("dry run extracts and redacts without calling a model", async () => {
    const root = await setup();
    const result = await runIngest({ sourceDir: root, outDir: root, dryRun: true });

    expect(result.sources).toEqual([
      expect.objectContaining({
        name: "cv",
        pages: 1,
        redacted: { nationalId: 1, salary: 0, personal: 0 },
      }),
    ]);
    expect(result.written).toEqual([]);
  });

  it("sends only redacted text to the model and writes valid drafts", async () => {
    const root = await setup();
    const { model, prompts } = fakeModel(draft);
    const result = await runIngest({ sourceDir: root, outDir: root, model });

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Senior Developer at Acme");
    expect(prompts[0]).not.toContain("1234567890");
    expect(result.written).toEqual([
      "profile.draft.yaml",
      "contact.draft.yaml",
      "experience.draft.yaml",
      "skills.draft.yaml",
    ]);
    expect(result.issues).toEqual([]);
    expect(result.budget?.status).toBe("ok");
    expect(await readFile(path.join(root, "contact.draft.yaml"), "utf8")).toBe(
      "id: contact\nemail: jane@example.com\n",
    );
  });

  it("reports schema issues in the draft instead of failing", async () => {
    const root = await setup();
    const bad = { ...draft, experience: [{ ...draft.experience[0], id: "Acme Job" }] };
    const result = await runIngest({ sourceDir: root, outDir: root, model: fakeModel(bad).model });

    expect(result.issues).toEqual([
      expect.stringMatching(/^experience\.yaml \[0\] id: must be "exp-"/),
    ]);
    expect(await readdir(root)).toContain("experience.draft.yaml");
  });
});
