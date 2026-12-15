import { describe, expect, it } from "vitest";

import { describeError, toRequestMessages } from "./client";
import type { ChatUIMessage } from "./events";
import { CHAT_LIMITS } from "./limits";
import { chatRequestSchema } from "./request";
import { describeAnswer, stripCitations } from "./view";

type Parts = ChatUIMessage["parts"];
const message = (role: "user" | "assistant", parts: Parts): ChatUIMessage => ({
  id: crypto.randomUUID(),
  role,
  parts,
});
const text = (value: string): Parts[number] => ({ type: "text", text: value });
const revision: Parts[number] = { type: "data-revision", data: { reason: "unverified_numbers" } };
const checked: Parts[number] = {
  type: "data-result",
  data: { citations: [], checks: { invalidCitations: 0, unverifiedNumbers: [] } },
};

describe("describeAnswer", () => {
  it("shows only the text after a revision", () => {
    const parts = [text("He has 12 years."), revision, text("He has 8 "), text("years."), checked];
    expect(describeAnswer(message("assistant", parts))).toMatchObject({
      text: "He has 8 years.",
      revised: true,
      result: { checks: { unverifiedNumbers: [] } },
    });
  });

  it("is empty right after a withdrawal, and unchecked until the result arrives", () => {
    const view = describeAnswer(message("assistant", [text("He has 12 years."), revision]));
    expect(view.text).toBe("");
    expect(view.result).toBeUndefined();
  });
});

describe("stripCitations", () => {
  it("hides markers and keeps Markdown links", () => {
    expect(stripCitations("He uses .NET [exp-a] [proj-b]. See [GitHub](https://x.test).")).toBe(
      "He uses .NET. See [GitHub](https://x.test).",
    );
  });
});

describe("toRequestMessages", () => {
  it("builds a body the server accepts, without empty or withdrawn answers", () => {
    const messages = toRequestMessages([
      message("user", [text("How long?")]),
      message("assistant", [text("12 years."), revision, text("8 years [exp-a]."), checked]),
      message("user", [text("Where?")]),
      message("assistant", []), // stopped before the first word
      message("user", [text("Which projects?")]),
    ]);
    expect(messages.map((m) => m.content)).toEqual([
      "How long?",
      "8 years [exp-a].",
      "Where?",
      "Which projects?",
    ]);
    expect(chatRequestSchema.safeParse({ messages }).success).toBe(true);
  });

  it("stays within the server's limits in a long conversation", () => {
    const turn = [message("user", [text("q")]), message("assistant", [text("a".repeat(9_000))])];
    const messages = toRequestMessages([
      ...Array.from({ length: 40 }, () => turn).flat(),
      message("user", [text("last")]),
    ]);
    expect(messages).toHaveLength(CHAT_LIMITS.historyMessages);
    expect(chatRequestSchema.safeParse({ messages }).success).toBe(true);
  });
});

describe("describeError", () => {
  it("shows our own API errors as written", () => {
    const body = { error: { code: "ai_busy", message: "The AI is busy." } };
    expect(describeError(new Error(JSON.stringify(body)))).toEqual(body.error);
  });

  it.each(["<html>504 at 10.0.0.1</html>", "null", '{"error":{"message":5}}'])(
    "never shows an unknown body: %s",
    (body) => {
      expect(describeError(new Error(body))).toEqual({
        code: "unknown",
        message: "The answer was interrupted. Please try again.",
      });
    },
  );

  it("explains a network failure", () => {
    expect(describeError(new TypeError("Failed to fetch")).code).toBe("network");
  });
});
