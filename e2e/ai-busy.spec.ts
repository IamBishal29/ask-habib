import { expect, test, type Page } from "@playwright/test";

const busy = {
  status: 503,
  json: {
    error: {
      code: "ai_busy",
      message: "No AI service can answer right now. Please try again in a few minutes.",
    },
  },
};

async function expectWayOut(page: Page) {
  await expect(page.getByRole("alert").filter({ hasText: "The AI is busy" })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /@/ })).toHaveAttribute("href", /^mailto:/);
  await expect(main.getByRole("link", { name: "Download CV (PDF)" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await main.getByRole("link", { name: "Habib's resume" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Syed Ahasan Habib");
}

test("a busy AI leaves the chat visitor with the resume and contact details", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill(busy));
  await page.goto("/");
  await page.getByLabel("Your question about Habib").fill("Where does he work?");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expectWayOut(page);
});

test("a busy AI leaves the JD match visitor with the same way out", async ({ page }) => {
  await page.route("**/api/jd-match", (route) => route.fulfill(busy));
  await page.goto("/jd-match");
  const text = "We are looking for a .NET developer who also knows some Rust.";
  await page.getByLabel("Job description").fill(text);
  await page.getByRole("button", { name: "Compare with his resume" }).click();
  await expect(page.getByLabel("Job description")).toHaveValue(text);
  await expectWayOut(page);
});
