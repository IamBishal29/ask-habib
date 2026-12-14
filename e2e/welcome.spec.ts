import { expect, test } from "@playwright/test";

test("contact and CV work without the AI", async ({ page, request }) => {
  await page.route("**/api/chat", (route) => route.abort());
  await page.goto("/");

  const cv = page.getByRole("link", { name: "Download CV (PDF)" });
  await expect(cv).toBeVisible();
  const file = await request.get((await cv.getAttribute("href"))!);
  expect(file.headers()["content-type"]).toContain("application/pdf");

  const trigger = page.getByRole("button", { name: "Contact" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Contact Habib" });
  await expect(dialog.getByRole("link", { name: /@/ })).toHaveAttribute("href", /^mailto:/);
  await expect(dialog.getByText("Dhaka, Bangladesh")).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("welcome screen fits without horizontal scrolling", async ({ page }) => {
  await page.goto("/");
  const questions = page.getByRole("list", { name: "Suggested questions" });
  await expect(questions.getByRole("button").last()).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
