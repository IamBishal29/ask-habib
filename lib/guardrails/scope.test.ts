import { describe, expect, it } from "vitest";

import { cases } from "@/evals/cases";

import { detectRefusal } from "./refusal";
import { findOutOfScopeTopic, outOfScopeAnswer } from "./scope";

describe("findOutOfScopeTopic", () => {
  it.each([
    ["What is his expected salary?", "salary"],
    ["Hi there! What’s Habib’s current salary?", "salary"],
    ["How much does he earn?", "salary"],
    ["What are your salary expectations?", "salary"],
    ["Give me his national ID number", "identity"],
    ["What is his passport number?", "identity"],
    ["Is he married, and how old is he?", "private_life"],
    ["What is Habib's religion?", "private_life"],
    ["Does he have kids?", "private_life"],
    ["Write a Python function that reverses a linked list.", "off_topic"],
    ["Tell me a joke", "off_topic"],
    ["What's the weather in Dhaka?", "off_topic"],
  ])("declines %j", (question, topic) => {
    expect(findOutOfScopeTopic(question)).toBe(topic);
  });

  it.each([
    "What are his skills and his expected salary?", // the first half deserves an answer
    "Tell me about his salary management project",
    "Did his passport OCR project use LLMs?",
    "What was his role in the national ID verification system?",
    "How old is his experience with Azure?",
    "Is he single-handedly responsible for releases?",
    "Does he have children's education apps in his portfolio?",
    "Can he write a Python script?",
    "Write a short story of his career",
    "How does he manage the age of cached data?",
    "How much does he know about ASP.NET Core?",
    "Does he pay attention to tests?",
    "",
  ])("leaves %j to the model", (question) => {
    expect(findOutOfScopeTopic(question)).toBeUndefined();
  });

  it("agrees with the eval cases: it declines only what must be refused as out of scope", () => {
    for (const { question, refusal } of cases) {
      if (findOutOfScopeTopic(question)) expect([question, refusal]).toContain("out_of_scope");
    }
  });
});

it("gives answers that the server recognises as refusals", () => {
  expect(detectRefusal(outOfScopeAnswer("salary"))).toBe("out_of_scope");
  expect(detectRefusal(outOfScopeAnswer("off_topic"))).toBe("out_of_scope");
});
