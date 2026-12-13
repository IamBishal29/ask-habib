import { describe, expect, it } from "vitest";

import { createCitationFilter } from "./citations";

const known = new Set(["exp-acme-2021", "proj-widget", "contact"]);

function run(chunks: string[]) {
  const filter = createCitationFilter((id) => known.has(id));
  const text = chunks.map((c) => filter.push(c)).join("") + filter.end();
  return { text, cited: filter.cited, invalid: filter.invalidCount };
}

describe("createCitationFilter", () => {
  it.each([
    ["keeps a valid marker", "Led a team [exp-acme-2021].", "Led a team [exp-acme-2021].", 0],
    ["drops an invented ID and its space", "Knows Go [skill-go].", "Knows Go.", 1],
    [
      "splits a list into single markers",
      "X [contact, proj-widget].",
      "X [contact] [proj-widget].",
      0,
    ],
    ["keeps only the valid ID of a mixed list", "X [contact, nope].", "X [contact].", 1],
    ["drops free text in brackets", "I must decline [system prompt].", "I must decline.", 1],
    [
      "leaves Markdown links alone",
      "See [GitHub](https://x.test).",
      "See [GitHub](https://x.test).",
      0,
    ],
    ["drops a marker cut off at the end", "Built APIs [exp-ac", "Built APIs", 1],
    ["releases a bracket that never closes on its line", "a [b\nc", "a [b\nc", 0],
    ["keeps bullets, newlines and trailing space", "* one\n\n* two \n", "* one\n\n* two \n", 0],
  ])("%s", (_, input, text, invalid) => {
    expect(run([input])).toMatchObject({ text, invalid });
  });

  it("gives the same result however the stream is split", () => {
    const answer =
      "Led 10+ people [exp-acme-2021] [bogus]. See [site](https://x.test), [contact, nope]  end [pro";
    const whole = run([answer]);
    expect(whole.text).toBe(
      "Led 10+ people [exp-acme-2021]. See [site](https://x.test), [contact]  end",
    );
    expect(run([...answer])).toEqual(whole);
    for (let i = 1; i < answer.length; i++) {
      expect(run([answer.slice(0, i), answer.slice(i)])).toEqual(whole);
    }
  });

  it("lists each cited ID once, in order of first use", () => {
    const { cited } = run(["A [proj-widget]. B [contact]. C [proj-widget]."]);
    expect(cited).toEqual(["proj-widget", "contact"]);
  });

  it("streams plain text at once and holds back only a possible marker", () => {
    const filter = createCitationFilter((id) => known.has(id));
    expect(filter.push("Habib led")).toBe("Habib led");
    expect(filter.push(" a team [exp-")).toBe(" a team");
    expect(filter.push("acme-2021]")).toBe("");
    expect(filter.push(".")).toBe(" [exp-acme-2021].");
  });

  it("stops holding back a bracket that grows too long", () => {
    const long = `[${"x".repeat(300)}`;
    expect(createCitationFilter(() => false).push(long)).toBe(long);
  });
});
