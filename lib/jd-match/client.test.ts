import { afterEach, describe, expect, it, vi } from "vitest";

import { lengthProblem, requestJdMatch, shortenQuote } from "./client";
import { JD_LIMITS } from "./types";

afterEach(() => vi.unstubAllGlobals());

const signal = new AbortController().signal;
const stubFetch = (mock: typeof fetch) => vi.stubGlobal("fetch", mock);

describe("lengthProblem", () => {
  it("accepts exactly what the server accepts, ignoring surrounding whitespace", () => {
    expect(lengthProblem("x".repeat(JD_LIMITS.minChars))).toBeUndefined();
    expect(lengthProblem(`  ${"x".repeat(JD_LIMITS.maxChars)}\n`)).toBeUndefined();
  });

  it("says what is wrong", () => {
    expect(lengthProblem(" \n ")).toMatch(/Paste/);
    expect(lengthProblem("x".repeat(JD_LIMITS.minChars - 1))).toMatch(/too short/);
    expect(lengthProblem("x".repeat(JD_LIMITS.maxChars + 1_234))).toMatch(/1,234 characters/);
  });
});

describe("shortenQuote", () => {
  it("keeps short quotes and cuts long ones at a word", () => {
    expect(shortenQuote("Built APIs.")).toBe("Built APIs.");
    const long = "word ".repeat(100).trim();
    const short = shortenQuote(long);
    expect(short.length).toBeLessThanOrEqual(221);
    expect(short).toMatch(/word…$/);
    expect(long.startsWith(short.slice(0, -1))).toBe(true);
  });
});

describe("requestJdMatch", () => {
  it("shows our own error messages, but never a foreign error page", async () => {
    const error = { code: "ai_busy", message: "The AI is busy." };
    stubFetch(async () => Response.json({ error }, { status: 503 }));
    expect(await requestJdMatch("jd", signal)).toEqual({ ok: false, message: error.message });

    stubFetch(async () => new Response("<h1>Gateway stack trace</h1>", { status: 504 }));
    const foreign = await requestJdMatch("jd", signal);
    expect(foreign).toEqual({ ok: false, message: expect.stringMatching(/comparison failed/) });
  });

  it("explains a lost connection and stays silent after a cancel", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    const lost = await requestJdMatch("jd", signal);
    expect(lost).toEqual({ ok: false, message: expect.stringMatching(/connection/) });

    stubFetch(() => Promise.reject(new DOMException("Aborted", "AbortError")));
    expect(await requestJdMatch("jd", AbortSignal.abort())).toBeUndefined();
  });
});
