import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { defaultKnowledgeDir, loadKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import { personJsonLd } from "@/lib/resume-seo";

import { formatMonth, formatPeriod } from "./dates";
import { Resume } from "./resume";

const fixture = path.join(process.cwd(), "lib/knowledge/__fixtures__/valid");

describe("Resume", () => {
  // The fixture has every kind of section; the real one is what citation chips link to.
  it.each([
    ["fixture", fixture],
    ["real knowledge base", defaultKnowledgeDir],
  ])("has exactly one anchor for every citable section: %s", async (_name, dir) => {
    const kb = await loadKnowledgeBase(dir);
    const html = renderToStaticMarkup(<Resume kb={kb} />);
    const anchors = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(anchors.sort()).toEqual([...kb.sections.keys()].sort());
  });
});

describe("dates", () => {
  it("formats months, years and open periods", () => {
    expect(formatMonth("2025-08")).toBe("Aug 2025");
    expect(formatMonth("2018")).toBe("2018");
    expect(formatPeriod("2021-04", "present")).toBe("Apr 2021 – Present");
  });
});

describe("personJsonLd", () => {
  let kb: KnowledgeBase;
  beforeAll(async () => {
    kb = await loadKnowledgeBase(fixture);
  });

  it("describes the person without email or phone", () => {
    const json = personJsonLd(kb);
    expect(JSON.parse(json)).toMatchObject({ "@type": "Person", name: kb.profile.name });
    expect(json).not.toContain(kb.contact.email);
    expect(json).not.toContain(kb.contact.phone);
  });

  it("cannot be closed early by text in the knowledge base", () => {
    const profile = { ...kb.profile, headline: "</script><script>alert(1)</script>" };
    expect(personJsonLd({ ...kb, profile })).not.toContain("<");
  });
});
