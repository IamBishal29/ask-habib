import { cvUrl, jdMatchUrl, resumeUrl } from "@/lib/site";

/**
 * Production smoke check: is the deployed site up and wired correctly? Cheap by default: pages,
 * the CV, and invalid API requests, which fail validation before the rate limiter and the LLM.
 * `ask` adds one real question, which uses LLM quota and one rate-limit allowance.
 */
export interface SmokeOptions {
  /** Ask one real question and expect a cited answer. */
  ask?: boolean;
  /** The site must allow search engines (production) or forbid them (previews). */
  indexable?: boolean;
}

export interface SmokeResult {
  name: string;
  ok: boolean;
  detail: string;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const QUESTION = "What is his current role?";

export async function runSmoke(
  base: URL,
  options: SmokeOptions = {},
  fetchImpl: Fetch = fetch,
): Promise<SmokeResult[]> {
  const url = (path: string) => new URL(path, base).toString();
  const check = async (name: string, run: () => Promise<string>): Promise<SmokeResult> => {
    try {
      return { name, ok: true, detail: await run() };
    } catch (error) {
      return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
    }
  };
  const get = async (path: string, type: string) => {
    const response = await fetchImpl(url(path), { redirect: "follow" });
    expectStatus(response, 200);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes(type)) throw new Error(`content-type ${contentType}, not ${type}`);
    return response;
  };

  const results = [
    await check("home page", async () => {
      const html = await (await get("/", "text/html")).text();
      if (options.indexable !== undefined) {
        const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
        if (noindex === options.indexable) {
          throw new Error(options.indexable ? "has noindex in production" : "can be indexed");
        }
      }
      return "200";
    }),
    await check("resume page", async () => {
      const html = await (await get(resumeUrl, "text/html")).text();
      const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
      if (!canonical?.startsWith("https://")) {
        throw new Error(`canonical link ${canonical ?? "missing"}, expected https`);
      }
      return `canonical ${canonical}`;
    }),
    await check("JD match page", async () => (await get(jdMatchUrl, "text/html"), "200")),
    await check("CV download", async () => (await get(cvUrl, "application/pdf"), "200")),
    await check("chat rejects a bad request", () => rejectsBadBody("/api/chat")),
    await check("JD match rejects a bad request", () => rejectsBadBody("/api/jd-match")),
  ];
  if (options.ask) results.push(await check("chat answers with a citation", askOnce));
  return results;

  async function rejectsBadBody(path: string) {
    const response = await fetchImpl(url(path), { method: "POST", body: "{}" });
    expectStatus(response, 400);
    return "400";
  }

  async function askOnce() {
    const response = await fetchImpl(url("/api/chat"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: QUESTION }] }),
    });
    expectStatus(response, 200);
    const result = finalEvent(await response.text());
    if (!result) throw new Error("no final data-result event");
    if (result.refusal) throw new Error(`refused (${result.refusal.reason})`);
    if (result.citations.length === 0) throw new Error("answer has no citation");
    return `cites ${result.citations.join(", ")}`;
  }
}

function expectStatus(response: Response, status: number) {
  if (response.status !== status) throw new Error(`status ${response.status}, expected ${status}`);
}

interface FinalResult {
  citations: string[];
  refusal?: { reason: string };
}

/** Reads the `data-result` event from a UI message stream (server-sent events). */
export function finalEvent(body: string): FinalResult | undefined {
  for (const line of body.split("\n")) {
    if (!line.startsWith("data: {")) continue;
    const event = JSON.parse(line.slice(6)) as { type?: string; data?: FinalResult };
    if (event.type === "data-result") return event.data;
  }
  return undefined;
}
