import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { FAKE_GROQ_URL } from "./support/fake-groq-config";

/** Everything is real except the model: see `support/fake-groq.ts`. */
test("streams an answer through the real route and shows only real sources", async ({
  page,
  request,
}) => {
  const runId = randomUUID();
  await page.goto("/");
  const input = page.getByLabel("Your question about Habib");
  await input.fill(`Where does Habib work? (run ${runId})`);
  const answered = page.waitForResponse("**/api/chat");
  await input.press("Enter");

  // The model is still "thinking" about the second half, so this text was streamed.
  await expect(page.locator("strong", { hasText: "BJIT Limited" })).toBeVisible();
  const sources = page.getByRole("region", { name: "Sources" });
  await expect(sources).toBeHidden();
  await expect(page.getByText("He once worked at a bank")).toBeHidden();

  await request.post(`${FAKE_GROQ_URL}/release/${runId}`);
  await expect(page.getByText("He once worked at a bank")).toBeVisible();
  await expect(sources.getByRole("link")).toHaveCount(1);
  // The page hides unknown sources too, so look at what the server sent.
  const sent = await (await answered).text();
  expect(sent).toContain('"invalidCitations":1');
  expect(sent).not.toContain("ented-bank");

  const [resume] = await Promise.all([
    page.waitForEvent("popup"),
    sources.getByRole("link", { name: /BJIT Limited/ }).click(),
  ]);
  await expect(resume).toHaveURL(/\/resume#exp-bjit-2021$/);
  await expect(
    resume.getByRole("heading", { name: /Principal Software Engineer/ }),
  ).toBeInViewport();
});
