import { afterEach, describe, expect, it, vi } from "vitest";

import { createRateLimiter, type Counter } from "./limiter";
import { createUpstashLimiter } from "./upstash";
import { networkOf, visitorKey } from "./visitor";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const IP = "203.0.113.7";
const from = (ip?: string) =>
  new Request("http://test", { headers: ip ? { "x-forwarded-for": ip } : {} });

/** Counts in memory. The real sliding window runs inside Redis. */
function fakeCounter(max: number) {
  const used = new Map<string, number>();
  const limit = vi.fn<Counter["limit"]>(async (key) => {
    const count = used.get(key) ?? 0;
    if (count < max) used.set(key, count + 1);
    return { success: count < max, reset: Date.now() + 60_000 };
  });
  return { limit, used };
}

function setup(visitorMax: number, siteMax: number) {
  const visitor = fakeCounter(visitorMax);
  const site = fakeCounter(siteMax);
  const log = vi.fn();
  const check = createRateLimiter({ route: "chat", visitor, site, secret: "s", log });
  return { visitor, site, log, check };
}

describe("createRateLimiter", () => {
  it("limits each visitor separately and leaves the site's supply alone once blocked", async () => {
    const { check, site, log } = setup(2, 100);
    await check(from(IP));
    await check(from(IP));
    const blocked = await check(from(IP));
    expect(blocked).toMatchObject({ allowed: false, scope: "visitor" });
    expect(blocked).toHaveProperty("retryAfterSeconds", 60);
    expect(site.used.get("all")).toBe(2);
    expect(log).toHaveBeenCalledWith({ event: "rate_limited", route: "chat", scope: "visitor" });

    expect(await check(from("198.51.100.1"))).toEqual({ allowed: true });
  });

  it("stops many visitors together at the site's limit", async () => {
    const { check } = setup(5, 3);
    for (const n of [1, 2, 3]) expect((await check(from(`10.0.0.${n}`))).allowed).toBe(true);
    expect(await check(from("10.0.0.4"))).toMatchObject({ allowed: false, scope: "site" });
  });

  it("allows the request when the store fails, and logs it without details", async () => {
    const broken = { limit: () => Promise.reject(new Error(`failed for ${IP}`)) };
    const log = vi.fn();
    const options = { route: "chat", visitor: broken, site: broken, secret: "s", log } as const;
    expect(await createRateLimiter(options)(from(IP))).toEqual({ allowed: true });
    const event = { event: "rate_limit_unavailable", route: "chat", reason: "Error" };
    expect(log.mock.calls).toEqual([[event]]);
  });

  it("gives the store and the log neither the IP nor a hash without the secret", async () => {
    const { check, visitor, log } = setup(0, 0);
    await check(from(IP));
    const seen = JSON.stringify([visitor.limit.mock.calls, log.mock.calls]);
    expect(seen).not.toContain(IP);
    expect(visitorKey(from(IP), "s")).not.toBe(visitorKey(from(IP), "other"));
  });
});

describe("networkOf", () => {
  it.each([
    ["IPv4", "203.0.113.7", "203.0.113.7"],
    ["IPv4 written as IPv6", "::ffff:203.0.113.7", "203.0.113.7"],
    ["IPv6", "2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2"],
    ["IPv6, other host in the same network", "2001:0DB8:1:2::1", "2001:db8:1:2"],
    ["IPv6 with zeros left out", "2001:db8::1", "2001:db8:0:0"],
  ])("%s", (_, ip, expected) => expect(networkOf(ip)).toBe(expected));

  it("puts visitors without an address in one group", () => {
    expect(visitorKey(from(), "s")).toBe(visitorKey(from(), "s"));
  });
});

/** The real Upstash library, with only the network replaced. */
describe("createUpstashLimiter", () => {
  const env = {
    UPSTASH_REDIS_REST_URL: "https://redis.test",
    UPSTASH_REDIS_REST_TOKEN: "token",
  };
  /** One reply per batch: the remaining requests, or -1 if there are none. */
  const redisReturns = (...remaining: number[]) => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json([{ result: [remaining.shift() ?? 0, 15] }]),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("checks the visitor, then the site, with the limits of the route", async () => {
    const fetchMock = redisReturns(14, 59);
    expect(await createUpstashLimiter("chat", env)(from(IP))).toEqual({ allowed: true });
    const bodies = fetchMock.mock.calls.map(([, init]) => String(init?.body));
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toMatch(/ratelimit:chat:visitor:[0-9a-f]{32}:.*,15,/);
    expect(bodies[1]).toMatch(/ratelimit:chat:site:all:.*,60,/);
    expect(bodies.join()).not.toContain(IP);
  });

  it("asks Redis again after a block, because a sliding window frees up gradually", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    redisReturns(-1, 0, 10);
    const check = createUpstashLimiter("chat", env);
    expect((await check(from(IP))).allowed).toBe(false);
    expect((await check(from(IP))).allowed).toBe(true);
  });

  it("allows and reports the request when Redis is down or too slow", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect(await createUpstashLimiter("chat", env)(from(IP))).toEqual({ allowed: true });
    expect(String(warn.mock.lastCall)).toContain("rate_limit_unavailable");

    vi.stubGlobal("fetch", () => new Promise(() => {}));
    expect(await createUpstashLimiter("chat", env)(from(IP))).toEqual({ allowed: true });
    expect(String(warn.mock.lastCall)).toContain("timeout");
  });

  it("allows everything without keys, and complains about that only in production", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await createUpstashLimiter("chat", {})(from(IP))).toEqual({ allowed: true });
    expect(error).not.toHaveBeenCalled();
    createUpstashLimiter("chat", { NODE_ENV: "production" });
    expect(String(error.mock.lastCall)).toContain("not_configured");
  });
});
