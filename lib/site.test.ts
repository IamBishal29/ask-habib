import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cvUrl, pageTitle, siteName } from "./site";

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
