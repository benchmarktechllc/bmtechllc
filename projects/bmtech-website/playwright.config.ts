import { defineConfig, devices } from "@playwright/test";

const ROOT_URL = "http://127.0.0.1:4173/";
const SUB_URL = "http://127.0.0.1:4174/preview/e2e/";

// PREVIEW_URL runs the smoke tests against an already-deployed site (root path only, no local servers).
const PREVIEW_URL = process.env.PREVIEW_URL
  ? new URL(process.env.PREVIEW_URL.replace(/\/?$/, "/")).href
  : undefined;
if (PREVIEW_URL && !PREVIEW_URL.startsWith("https://")) {
  throw new Error("PREVIEW_URL must be an https URL");
}

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { trace: "retain-on-failure", serviceWorkers: "block" },
  projects: PREVIEW_URL
    ? [{ name: "root", use: { ...devices["Desktop Chrome"], baseURL: PREVIEW_URL } }]
    : [
        { name: "root", use: { ...devices["Desktop Chrome"], baseURL: ROOT_URL } },
        {
          name: "subpath",
          use: { ...devices["Desktop Chrome"], baseURL: SUB_URL },
        },
      ],
  webServer: PREVIEW_URL
    ? undefined
    : [
        {
          command: "node scripts/serve-static.mjs e2e-dist/root 4173",
          url: ROOT_URL,
          reuseExistingServer: !process.env.CI,
        },
        {
          command: "node scripts/serve-static.mjs e2e-dist/sub 4174 /preview/e2e",
          url: SUB_URL,
          reuseExistingServer: !process.env.CI,
        },
      ],
});
