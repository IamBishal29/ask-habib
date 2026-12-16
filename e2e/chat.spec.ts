import { expect, test, type Page } from "@playwright/test";

/** Answers in the browser, so no LLM is called. `chat-flow.spec.ts` goes through the real route. */
async function mockAnswer(page: Page, delta: string, extra: object = {}) {
  const checks = { invalidCitations: 0, unverifiedNumbers: [] };
  const events = [
    { type: "start" },
    { type: "text-start", id: "answer-1" },
    { type: "text-delta", id: "answer-1", delta },
    { type: "text-end", id: "answer-1" },
    { type: "data-result", data: { citations: [], checks, ...extra } },
    { type: "finish" },
  ];
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
    }),
  );
}

test("answers by keyboard without horizontal scrolling", async ({ page }) => {
  const long = `averyveryverylongunbrokenword${"x".repeat(80)}`;
  await mockAnswer(
    page,
    `He builds **.NET** apps:\n\n- one\n- ${long}\n\n\`\`\`\n${long}\n\`\`\``,
    {
      citations: [
        { id: "proj-a", kind: "project", title: "Project A" },
        { id: "exp-b", kind: "experience", title: long },
      ],
    },
  );
  await page.goto("/");
  const input = page.getByLabel("Your question about Habib");
  await input.fill("What does he build?");
  await input.press("Enter");

  await expect(page.locator("strong", { hasText: ".NET" })).toBeVisible();
  await expect(input).toBeFocused();
  const source = page.getByRole("link", { name: /^Project: Project A/ });
  await expect(source).toHaveAttribute("href", "/resume#proj-a");
  await input.press("Shift+Tab"); // back from the input to the last source, then the first
  await page.keyboard.press("Shift+Tab");
  await expect(source).toBeFocused();
  const overflow = await page.evaluate(() => {
    const region = document.querySelector('[role="region"]')!;
    return [document.documentElement, region].map((el) => el.scrollWidth - el.clientWidth);
  });
  expect(overflow).toEqual([0, 0]);
});

test("theme choice survives a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const messages: string[] = [];
  page.on("console", (m) => m.type() === "error" && messages.push(m.text()));
  await page.goto("/");
  await page.getByRole("button", { name: /dark theme/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(messages).toEqual([]);
});
