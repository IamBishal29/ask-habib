import { defineConfig, devices } from "@playwright/test";

import { FAKE_GROQ_KEY, FAKE_GROQ_URL } from "./e2e/support/fake-groq-config";

/** Not 3000: a dev server there has real keys, and the tests must never reach them. */
const port = 3100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
  ],
  webServer: [
    { command: "pnpm exec tsx e2e/support/fake-groq.ts", url: FAKE_GROQ_URL },
    {
      command: `pnpm build && pnpm start --port ${port}`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 180_000,
      // These win over .env.local. Blank = no fallback provider, no shared limits, no question log.
      env: {
        GROQ_API_KEY: FAKE_GROQ_KEY,
        GROQ_TEST_URL: FAKE_GROQ_URL,
        GEMINI_API_KEY: "",
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      },
    },
  ],
});
