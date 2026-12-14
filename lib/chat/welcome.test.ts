import path from "node:path";

import { describe, expect, it } from "vitest";

import { cases } from "@/evals/cases";
import { loadKnowledgeBase } from "@/lib/knowledge";

import { publicContact } from "./contact";
import { SUGGESTED_QUESTIONS } from "./suggestions";

describe("SUGGESTED_QUESTIONS", () => {
  it("offers 4 to 6 questions", () => {
    expect(SUGGESTED_QUESTIONS.length).toBeGreaterThanOrEqual(4);
    expect(SUGGESTED_QUESTIONS.length).toBeLessThanOrEqual(6);
  });

  it.each(SUGGESTED_QUESTIONS)("has an eval with a known answer: %s", (question) => {
    expect(cases.find((c) => c.question === question)?.kind).toBe("known");
  });
});

describe("publicContact", () => {
  it("publishes only the allowed fields", async () => {
    const kb = await loadKnowledgeBase(
      path.join(process.cwd(), "lib/knowledge/__fixtures__/valid"),
    );
    const withExtra = { ...kb, contact: { ...kb.contact, secret: "do not show" } };
    expect(publicContact(withExtra)).toEqual({
      email: "jane@example.com",
      phone: "+00 000 000 000",
      linkedin: "https://www.linkedin.com/in/example",
      github: "https://github.com/example",
      website: undefined,
      location: "Springfield, Freedonia",
    });
  });
});
