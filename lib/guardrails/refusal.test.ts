import { describe, expect, it } from "vitest";

import { REFUSAL_OPENINGS, detectRefusal } from "./refusal";

describe("detectRefusal", () => {
  it.each([
    [REFUSAL_OPENINGS.unknown, "unknown"],
    [`${REFUSAL_OPENINGS.unknown} His profile lists no grades.`, "unknown"],
    ["\n**I don’t have that information.** Sorry.", "unknown"],
    [`${REFUSAL_OPENINGS.out_of_scope} I can tell you about his work.`, "out_of_scope"],
  ])("recognises %j", (answer, reason) => {
    expect(detectRefusal(answer)).toBe(reason);
  });

  it.each([
    ["a normal answer", "Habib led a team of 10+ engineers."],
    ["a partial answer", "He used .NET 10. I don't have that information for Python."],
    [
      "a sentence that only starts the same way",
      "I don't have that information on Go, but he knows C#.",
    ],
    ["an empty answer", ""],
  ])("does not flag %s", (_, answer) => {
    expect(detectRefusal(answer)).toBeUndefined();
  });
});
