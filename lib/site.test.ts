import { describe, expect, it } from "vitest";

import { pageTitle, siteName } from "./site";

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
