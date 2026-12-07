import { defineConfig, devices } from "@playwright/test";

const ROOT_URL = "http://127.0.0.1:4173/";
const SUB_URL = "http://127.0.0.1:4174/preview/e2e/";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { trace: "retain-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "root", use: { ...devices["Desktop Chrome"], baseURL: ROOT_URL } },
    {
      name: "subpath",
      use: { ...devices["Desktop Chrome"], baseURL: SUB_URL },
    },
  ],
  webServer: [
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
