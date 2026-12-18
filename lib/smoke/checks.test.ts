import { describe, expect, it } from "vitest";

import { finalEvent, runSmoke } from "./checks";

const base = new URL("https://ask-habib.vercel.app");
const html = (body: string) =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const resumeHtml = '<link rel="canonical" href="https://ask-habib.vercel.app/resume"/>';
const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");

/** A healthy production site; `overrides` replaces the answer for one path. */
function fakeSite(overrides: Record<string, () => Response> = {}) {
  const calls: string[] = [];
  const fetchImpl = async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    calls.push(`${init?.method ?? "GET"} ${pathname}`);
    if (overrides[pathname]) return overrides[pathname]();
    if (pathname === "/resume") return html(resumeHtml);
    if (pathname.endsWith(".pdf")) {
      return new Response("%PDF", { headers: { "content-type": "application/pdf" } });
    }
    if (pathname.startsWith("/api/")) {
      const body = JSON.parse(String(init?.body)) as { messages?: unknown };
      if (!body.messages) return new Response("{}", { status: 400 });
      const data = { citations: ["exp-bjit-2021"], checks: {} };
      return new Response(sse({ type: "text-delta", delta: "Hi" }, { type: "data-result", data }));
    }
    return html("<html>AskHabib</html>");
  };
  return { calls, fetchImpl };
}

const failed = (results: Awaited<ReturnType<typeof runSmoke>>) =>
  results.filter((r) => !r.ok).map((r) => `${r.name}: ${r.detail}`);

describe("runSmoke", () => {
  it("passes a healthy site without calling the LLM by default", async () => {
    const { calls, fetchImpl } = fakeSite();
    const results = await runSmoke(base, {}, fetchImpl);
    expect(failed(results)).toEqual([]);
    expect(results).toHaveLength(6);
    // Only invalid bodies reach the APIs: no LLM call, no rate-limit allowance used.
    expect(calls.filter((c) => c.startsWith("POST"))).toEqual([
      "POST /api/chat",
      "POST /api/jd-match",
    ]);
  });

  it("asks one real question only when asked to", async () => {
    const { fetchImpl } = fakeSite();
    const results = await runSmoke(base, { ask: true }, fetchImpl);
    expect(results.at(-1)).toEqual({
      name: "chat answers with a citation",
      ok: true,
      detail: "cites exp-bjit-2021",
    });
  });

  it("reports a down page, a relative canonical link and an API that accepts junk", async () => {
    const { fetchImpl } = fakeSite({
      "/jd-match": () => new Response("", { status: 500 }),
      "/resume": () => html('<link rel="canonical" href="http://localhost:3000/resume"/>'),
      "/api/chat": () => new Response("{}", { status: 200 }),
    });
    expect(failed(await runSmoke(base, {}, fetchImpl))).toEqual([
      "resume page: canonical link http://localhost:3000/resume, expected https",
      "JD match page: status 500, expected 200",
      "chat rejects a bad request: status 200, expected 400",
    ]);
  });

  it("checks that production can be indexed and previews cannot", async () => {
    const noindex = fakeSite({
      "/": () => html('<meta name="robots" content="noindex, nofollow"/>'),
    });
    expect(failed(await runSmoke(base, { indexable: true }, noindex.fetchImpl))).toEqual([
      "home page: has noindex in production",
    ]);
    expect(failed(await runSmoke(base, { indexable: false }, fakeSite().fetchImpl))).toEqual([
      "home page: can be indexed",
    ]);
  });

  it("fails the real question on a refusal or a missing citation", async () => {
    const answer = (data: object) => () => new Response(sse({ type: "data-result", data }));
    const refused = fakeSite({
      "/api/chat": answer({ citations: [], refusal: { reason: "unknown" } }),
    });
    const results = await runSmoke(base, { ask: true }, refused.fetchImpl);
    expect(results.filter((r) => !r.ok).map((r) => r.detail)).toContain("refused (unknown)");
  });

  it("turns a network error into a failed check instead of a crash", async () => {
    const results = await runSmoke(base, {}, async () => {
      throw new Error("ENOTFOUND");
    });
    expect(results.every((r) => !r.ok && r.detail === "ENOTFOUND")).toBe(true);
  });
});

describe("finalEvent", () => {
  it("finds the data-result event and ignores other lines", () => {
    const body = sse({ type: "start" }, { type: "data-result", data: { citations: ["a"] } });
    expect(finalEvent(`: comment\n${body}data: [DONE]\n`)).toEqual({ citations: ["a"] });
    expect(finalEvent(sse({ type: "finish" }))).toBeUndefined();
  });
});
