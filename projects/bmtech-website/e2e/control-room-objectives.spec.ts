import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/*
 * Slice 15: each of the ten objectives is reachable from /control-room/ in <= 3 interactions
 * (click / tap / key activation; a select helper counts as 1; scrolling and reading do not count).
 * The Control Room primary nav is always visible, so the nav costs one interaction at both widths.
 */

const MAX = 3;

function counter() {
  let n = 0;
  return {
    get count() {
      return n;
    },
    async click(target: Locator) {
      n++;
      await target.click();
    },
    async select(target: Locator, value: string) {
      n++;
      await target.selectOption(value);
    },
    async nav(page: Page, name: string) {
      await this.click(
        page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name, exact: true }),
      );
    },
  };
}

const main = (page: Page) => page.locator("main");
const h1 = (page: Page) => page.locator("h1:visible");

for (const [label, width, height] of [
  ["desktop 1280", 1280, 800],
  ["mobile 360", 360, 740],
] as const) {
  test.describe(`objectives within ${MAX} interactions, ${label}`, () => {
    test.use({ viewport: { width, height } });

    test.beforeEach(async ({ page }) => {
      await page.goto("control-room/");
      await expect(h1(page)).toHaveCount(1);
    });

    test("1 understand the value proposition", async ({ page }) => {
      const i = counter();
      await expect(h1(page)).toContainText(/operating software/);
      await expect(page.getByRole("region", { name: "Fleet status" })).toBeVisible();
      await expect(page.locator("[data-simulated]:visible").first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("2 explore the agent catalog", async ({ page }) => {
      const i = counter();
      await i.click(main(page).getByRole("link", { name: "Browse the agent catalog" }));
      await expect(page).toHaveURL(/\/control-room\/agents\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("3 see a simulated agent demo", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Agents");
      await i.click(main(page).getByRole("link", { name: "Lead Qualifier" }));
      await i.click(page.getByRole("button", { name: "Run simulated agent" }));
      await expect(page.getByText(/RUN-[0-9A-Z]{6}/).first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("4 find an industry", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Agents");
      await i.select(page.getByLabel("Industry", { exact: true }), "retail");
      await expect(page).toHaveURL(/industry=retail/);
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("5 read a case study", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Missions");
      await i.click(main(page).locator('a[href*="/control-room/missions/"]').first());
      await expect(page).toHaveURL(/\/control-room\/missions\/[^/]+\/?$/);
      await expect(h1(page)).toBeVisible();
      await expect(main(page).locator("[data-illustrative]:visible").first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("6 estimate ROI", async ({ page }) => {
      const i = counter();
      await i.click(main(page).getByRole("link", { name: "Request deployment" }));
      await expect(page).toHaveURL(/\/control-room\/deploy\/?$/);
      await expect(page.getByTestId("roi-formula")).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("7 understand the method", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Protocol");
      await expect(page).toHaveURL(/\/control-room\/protocol\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("8 check credibility", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Intel");
      await expect(page).toHaveURL(/\/control-room\/intel\/?(#.*)?$/);
      await expect(page.locator("#credibility")).toBeVisible();
      await expect(page.locator("#credibility [data-illustrative]:visible").first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("9 read insights", async ({ page }) => {
      const i = counter();
      await i.nav(page, "Intel");
      await i.click(main(page).locator('a[href*="/control-room/intel/"]').first());
      await expect(page).toHaveURL(/\/control-room\/intel\/[^/]+\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("10 start an assessment", async ({ page }) => {
      const i = counter();
      await i.click(main(page).getByRole("link", { name: "Request deployment" }));
      await i.click(page.getByTestId("step-roi").getByRole("button", { name: /^Continue/ }));
      await expect(page.getByTestId("step-intake")).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });
  });
}
