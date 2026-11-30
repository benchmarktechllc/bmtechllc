import { defineConfig, devices } from "@playwright/test";

// For specs that need no app server (e.g. console-guard.spec.ts):
//   npx playwright test -c tests/playwright.noserver.config.ts console-guard
export default defineConfig({
  testDir: "./e2e",
  testMatch: /console-guard\.spec\.ts/,
  reporter: [["list"]],
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
