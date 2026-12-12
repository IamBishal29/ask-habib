import { fileURLToPath } from "node:url";

import { beforeAll, describe, expect, it } from "vitest";

import { loadKnowledgeBase } from "./load";
import { renderKnowledgeContext } from "./render";
import type { KnowledgeBase } from "./schema";

const fixture = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
let kb: KnowledgeBase;

beforeAll(async () => {
  kb = await loadKnowledgeBase(fixture);
});

describe("renderKnowledgeContext", () => {
  it("renders the fixture exactly as the prompt will see it", async () => {
    await expect(renderKnowledgeContext(kb)).toMatchFileSnapshot("./__fixtures__/valid.context.md");
  });

  it("marks every section id exactly once in a heading", () => {
    const text = renderKnowledgeContext(kb);
    for (const id of kb.sections.keys()) {
      const markers = text.match(new RegExp(String.raw`^#{2,3} \[${id}\] `, "gm")) ?? [];
      expect(markers, id).toHaveLength(1);
    }
  });

  it("is deterministic", async () => {
    const again = await loadKnowledgeBase(fixture);
    expect(renderKnowledgeContext(again)).toBe(renderKnowledgeContext(kb));
  });

  it("omits empty optional fields", () => {
    const text = renderKnowledgeContext(kb);
    expect(text).not.toMatch(/undefined|null|: $/m);
    expect(text).not.toContain("Website:");
  });
});
