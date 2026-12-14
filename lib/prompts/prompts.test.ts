import { readdir } from "node:fs/promises";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { REFUSAL_OPENINGS } from "@/lib/guardrails/refusal";
import { estimateTokens, loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";

import { buildChatSystemPrompt } from "./chat";
import { fillSlots } from "./fill";
import { buildJdMatchPrompt } from "./jd-match";
import { defaultPromptsDir, loadPrompt, parsePrompt } from "./load";

const fixture = path.join(process.cwd(), "lib/knowledge/__fixtures__/valid");
const withHeader = (header: string, body = "Be brief.") => `---\n${header}\n---\n\n${body}\n`;

describe("parsePrompt", () => {
  it("returns the version, a log reference and the text without the header", () => {
    expect(parsePrompt("demo.md", withHeader("id: demo\nversion: 3"))).toEqual({
      id: "demo",
      version: 3,
      ref: "demo@3",
      body: "Be brief.",
    });
  });

  it("accepts Windows line endings", () => {
    const raw = withHeader("id: demo\nversion: 1").replaceAll("\n", "\r\n");
    expect(parsePrompt("demo.md", raw).ref).toBe("demo@1");
  });

  it.each([
    ["no header", "Be brief.", /missing version header/],
    ["missing version", withHeader("id: demo"), /version/],
    ["version that is not a whole number", withHeader("id: demo\nversion: 1.5"), /version/],
    ["unknown header field", withHeader("id: demo\nversion: 1\nauthor: x"), /author/],
    ["broken YAML", withHeader("id: [demo"), /not valid YAML/],
    ["id that differs from the file name", withHeader("id: other\nversion: 1"), /does not match/],
    ["empty text", withHeader("id: demo\nversion: 1", ""), /empty/],
  ])("rejects a prompt with %s", (_, raw, message) => {
    expect(() => parsePrompt("demo.md", raw)).toThrow(message);
  });
});

describe("prompt files in the repository", () => {
  it("all have a valid header", async () => {
    const files = (await readdir(defaultPromptsDir)).filter((f) => f !== "README.md");
    expect(files).toContain("chat-system.md");
    for (const file of files) {
      await expect(loadPrompt(path.basename(file, ".md"))).resolves.toBeDefined();
    }
  });
});

describe("fillSlots", () => {
  const prompt = parsePrompt("demo.md", withHeader("id: demo\nversion: 1", "A {{one}} B {{two}}"));

  it("fills every slot and does not scan inserted values", () => {
    expect(fillSlots(prompt, { one: "{{two}}", two: "$&" })).toBe("A {{two}} B $&");
  });

  it("fails when slots and values do not match one to one", () => {
    expect(() => fillSlots(prompt, { one: "x" })).toThrow(/no value for \{\{two\}\}/);
    expect(() => fillSlots(prompt, { one: "x", two: "y", three: "z" })).toThrow(/missing slot/);
    const twice = { ...prompt, body: "{{one}} {{one}}" };
    expect(() => fillSlots(twice, { one: "x" })).toThrow(/more than once/);
  });
});

describe("buildJdMatchPrompt", () => {
  it("embeds every section ID and stays within the instruction budget", async () => {
    const kb = await loadKnowledgeBase(fixture);
    const { system, promptVersion } = await buildJdMatchPrompt(kb);
    expect(promptVersion).toMatch(/^jd-match@\d+$/);
    for (const id of kb.sections.keys()) expect(system).toContain(`[${id}]`);
    const { body } = await loadPrompt("jd-match");
    expect(estimateTokens(body)).toBeLessThanOrEqual(1_000);
  });
});

describe("buildChatSystemPrompt", () => {
  let kb: KnowledgeBase;
  beforeAll(async () => {
    kb = await loadKnowledgeBase(fixture);
  });

  it("embeds every section ID, fills the slot and reports the version", async () => {
    const { system, promptVersion } = await buildChatSystemPrompt(kb);
    expect(promptVersion).toMatch(/^chat-system@\d+$/);
    expect(system).not.toContain("{{");
    for (const id of kb.sections.keys()) expect(system).toContain(`[${id}]`);
  });

  it("tells the model the same refusal sentences the server recognises", async () => {
    const { system } = await buildChatSystemPrompt(kb);
    for (const sentence of Object.values(REFUSAL_OPENINGS)) expect(system).toContain(sentence);
  });

  it("inserts knowledge text literally, including $ patterns", async () => {
    const tricky = { ...kb, profile: { ...kb.profile, summary: "Saved $& and $1 in costs." } };
    const { system } = await buildChatSystemPrompt(tricky);
    expect(system).toContain("Saved $& and $1 in costs.");
  });

  it("keeps the instructions within the 1,000-token share of ADR 0002", async () => {
    const { body } = await loadPrompt("chat-system");
    expect(estimateTokens(body)).toBeLessThanOrEqual(1_000);
  });
});
