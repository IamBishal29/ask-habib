import { Redis } from "@upstash/redis";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cases } from "@/evals/cases";

import { toEntry, type QuestionEntry } from "./entry";
import { maskQuestion } from "./mask";
import { createQuestionRecorder } from "./recorder";
import { formatReport } from "./report";
import { createRedisQuestionStore } from "./store";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const now = new Date("2026-12-15T15:47:12Z");

describe("maskQuestion", () => {
  it.each([
    ["Mail me at jane.doe@acme.co.uk please", "Mail me at [email] please"],
    ["Call +880 1711-223344 or (020) 7946 0958", "Call [number] or ([number]"],
    ["See https://acme.com/jobs?id=7 or www.acme.com", "See [link] or [link]"],
    ["I'm on X as @jane_doe", "I'm on X as [handle]"],
    [
      "Hi, I'm Jane Doe from a bank. Does he know C#?",
      "Hi, I'm [name] from a bank. Does he know C#?",
    ],
    ["Would he work for $90,000 or 80k EUR?", "Would he work for [amount] or [amount]?"],
    ["আমার নম্বর ০১৭১১২২৩৩৪৪", "আমার নম্বর [number]"],
    ["two\nlines \u001b[31mred", "two lines [31mred"],
  ])("%j -> %j", (question, masked) => expect(maskQuestion(question)).toBe(masked));

  it.each([
    "What is his expected salary?",
    "Is 60000 BDT salary per month ok?",
    "My NID is 1234567890",
    "What is his date of birth?",
  ])("keeps nothing of %j", (question) => expect(maskQuestion(question)).toBeUndefined());

  it("leaves ordinary questions readable", () => {
    for (const text of [
      "Did he use .NET 10 or C# 14 in 2018-2021?",
      "Has he led a team of 10+ engineers?",
      ...cases.filter((c) => c.kind === "known").map((c) => c.question),
    ]) {
      expect(maskQuestion(text)).toBe(text);
    }
  });
});

describe("toEntry", () => {
  it("keeps the masked question, the hour, the outcome and the provider, and nothing else", () => {
    const asked = { question: "Go? a@b.io", outcome: "unknown", provider: "groq" } as const;
    expect(toEntry(asked, now)).toEqual({
      hour: "2026-12-15T15:00Z",
      outcome: "unknown",
      question: "Go? [email]",
      provider: "groq",
    });
  });

  it("keeps only the topic of a private question", () => {
    const asked = { question: "Is he married?", outcome: "out_of_scope", topic: "private_life" };
    expect(toEntry(asked as Parameters<typeof toEntry>[0], now)).toEqual({
      hour: "2026-12-15T15:00Z",
      outcome: "out_of_scope",
      topic: "private_life",
    });
  });
});

describe("createQuestionRecorder", () => {
  const asked = { question: "Where is Jane?", outcome: "answered" } as const;

  it("writes only after the response is finished", async () => {
    const append = vi.fn(async () => {});
    const tasks: (() => Promise<void>)[] = [];
    const schedule = (task: () => Promise<void>) => void tasks.push(task);
    createQuestionRecorder({ store: () => ({ append }), schedule, now: () => now })(asked);
    expect(append).not.toHaveBeenCalled();
    await tasks[0]?.();
    expect(append).toHaveBeenCalledWith(toEntry(asked, now));
  });

  it("survives every failure and does not log the question", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const append = () => Promise.reject(new Error(asked.question));
    let task: Promise<void> | undefined;
    createQuestionRecorder({ store: () => ({ append }), schedule: (t) => (task = t()) })(asked);
    await task;
    const broken = () => {
      throw new TypeError(asked.question);
    };
    createQuestionRecorder({ store: broken, schedule: () => {} })(asked);
    expect(consoleError.mock.calls).toEqual([
      ["question_log_error Error"],
      ["question_log_error TypeError"],
    ]);
  });

  it("does nothing without a store", () => {
    const schedule = vi.fn();
    createQuestionRecorder({ store: () => undefined, schedule })(asked);
    expect(schedule).not.toHaveBeenCalled();
  });
});

/** The real Upstash client, with only the network replaced. */
describe("createRedisQuestionStore", () => {
  const entry: QuestionEntry = { hour: "2026-12-15T15:00Z", outcome: "unknown", question: "Go?" };
  const setup = (reply: (commands: unknown[][]) => unknown[]) => {
    const sent: unknown[][] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const commands = JSON.parse(String(init.body)) as unknown[][];
      sent.push(...commands);
      return Response.json(reply(commands).map((result) => ({ result })));
    });
    const redis = new Redis({ url: "https://redis.test", token: "t", enableTelemetry: false });
    return { store: createRedisQuestionStore(redis, "production"), sent };
  };

  it("sets the expiry in the same transaction as the question", async () => {
    const { store, sent } = setup((commands) => commands.map(() => 1));
    await store.append(entry);
    const key = "questions:production:2026-12-15";
    expect(sent).toEqual([
      ["rpush", key, JSON.stringify(entry)],
      ["ltrim", key, -500, -1],
      ["expireat", key, Date.parse("2027-01-14") / 1000],
    ]);
  });

  it("reads every kept day, oldest first, and skips damaged entries", async () => {
    const { store, sent } = setup((commands) =>
      commands.map((_, i) => (i === commands.length - 1 ? [JSON.stringify(entry), "broken"] : [])),
    );
    expect(await store.readAll(now)).toEqual([entry]);
    expect(sent).toHaveLength(31);
    expect(sent[0]?.[1]).toBe("questions:production:2026-11-15");
    expect(sent.at(-1)?.[1]).toBe("questions:production:2026-12-15");
  });
});

describe("formatReport", () => {
  const hour = "2026-12-15T15:00Z";
  const entries: QuestionEntry[] = [
    { hour, outcome: "answered", question: "Where does he work?" },
    { hour, outcome: "unknown", question: "Does he know Go?" },
    { hour, outcome: "unknown", question: "does he know go?" },
    { hour, outcome: "out_of_scope", topic: "salary" },
  ];

  it("shows gaps first, counts repeats and hides answered questions by default", () => {
    const report = formatReport(entries, false);
    expect(report).toContain("2x Does he know Go?");
    expect(report).toContain("1x (text not kept: salary)");
    expect(report.indexOf("gaps")).toBeLessThan(report.indexOf("Out of scope"));
    expect(report).not.toContain("Where does he work?");
    expect(formatReport(entries, true)).toContain("1x Where does he work?");
  });

  it("works for an empty log", () => expect(formatReport([], false)).toMatch(/^0 questions/));
});
