import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cvUrl, isIndexable, pageTitle, siteName, siteUrl } from "./site";

describe("pageTitle", () => {
  it("returns the site name when no page is given", () => {
    expect(pageTitle()).toBe(siteName);
  });

  it("ignores a blank page name", () => {
    expect(pageTitle("   ")).toBe(siteName);
  });

  it("prefixes the page name", () => {
    expect(pageTitle("Resume")).toBe("Resume · AskHabib");
  });
});

describe("cvUrl", () => {
  it("points to a file that exists in public/", () => {
    expect(existsSync(path.join(process.cwd(), "public", cvUrl))).toBe(true);
  });
});

describe("siteUrl", () => {
  it("prefers SITE_URL, then the Vercel production domain, then localhost", () => {
    const vercel = { VERCEL_PROJECT_PRODUCTION_URL: "ask-habib.vercel.app" };
    expect(siteUrl({ SITE_URL: "https://askhabib.dev", ...vercel }).origin).toBe(
      "https://askhabib.dev",
    );
    expect(siteUrl(vercel).origin).toBe("https://ask-habib.vercel.app");
    expect(siteUrl({}).origin).toBe("http://localhost:3000");
  });

  it("rejects a SITE_URL that is not a URL", () => {
    expect(() => siteUrl({ SITE_URL: "askhabib.dev" })).toThrow();
  });
});

describe("isIndexable", () => {
  it("allows search engines only in production", () => {
    expect(isIndexable({ VERCEL_ENV: "production" })).toBe(true);
    expect(isIndexable({ VERCEL_ENV: "preview" })).toBe(false);
    expect(isIndexable({})).toBe(false);
  });
});
