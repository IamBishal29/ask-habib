import { expect, test } from "@playwright/test";

test("compares a job description by keyboard without horizontal scrolling", async ({ page }) => {
  const long = `averyveryverylongunbrokenword${"x".repeat(80)}`;
  const quote = `Built ${long} with .NET`;
  await page.route("**/api/jd-match", (route) =>
    route.fulfill({
      json: {
        matches: [{ requirement: `.NET ${long}`, evidence: [{ sectionId: "proj-a", quote }] }],
        notEvidenced: [{ requirement: long }],
        gaps: [{ requirement: "Rust" }],
        citations: [{ id: "proj-a", kind: "project", title: long }],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Job match" }).click();
  await expect(page).toHaveTitle(/Job match/);

  const input = page.getByLabel("Job description");
  await input.fill("We are looking for a .NET developer who also knows some Rust.");
  await input.press("Tab");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { name: /for 1 of 3 requirements/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /^Project:/ })).toBeFocused();
  await expect(page.getByRole("region", { name: "Gaps (1)" })).toContainText("Rust");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
