import { expect, test } from "@playwright/test";

test("is complete without JavaScript and has SEO metadata", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/resume");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Syed Ahasan Habib");
  await expect(page.getByRole("heading", { name: "Experience" })).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Resume of/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/resume$/);
  const overflow = await page
    .locator("html")
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
});

test("a citation link scrolls to its section", async ({ page }) => {
  await page.goto("/resume#proj-talentlens");
  await expect(page.getByRole("heading", { name: "TalentLens" })).toBeInViewport();
});

test("prints dark text without the site header, even in the dark theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", media: "print" });
  await page.goto("/resume");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("link", { name: "AskHabib" })).toBeHidden();
  const lightness = await page
    .locator("body")
    .evaluate((body) => Number(/[\d.]+/.exec(getComputedStyle(body).color)?.[0]));
  expect(lightness).toBeLessThan(50);
});

test("the conversation survives a visit to the resume", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({ status: 503, json: { error: { code: "ai_busy", message: "Busy." } } }),
  );
  await page.goto("/");
  await page.getByLabel("Your question about Habib").fill("Where does he work?");
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Habib's resume" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Syed Ahasan Habib");
  await page.getByRole("link", { name: "AskHabib" }).click();
  await expect(page.getByText("Where does he work?")).toBeVisible();
});
