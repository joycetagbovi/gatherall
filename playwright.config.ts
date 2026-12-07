import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL, trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "pnpm dev --port 3100 --hostname localhost",
    url: baseURL,
    env: {
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || "local-playwright-secret-gather-0123456789",
      LOCAL_EMAIL_OUTBOX: "1",
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
