import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/*
 * Slice 11: each of the ten objectives is reachable from /blueprint/ in <= 3 interactions
 * (click / tap / key activation; scrolling and plain reading do not count).
 * At 360px the rail is a drawer, so using the rail costs one extra tap on "Contents".
 */

const MAX = 3;

function counter(page: Page, mobile: boolean) {
  let n = 0;
  return {
    get count() {
      return n;
    },
    async click(target: Locator) {
      n++;
      await target.click();
    },
    async key(key: string) {
      n++;
      await page.keyboard.press(key);
    },
    /** Navigate with the Contents rail (desktop) or the Contents drawer (mobile). */
    async rail(name: string) {
      if (mobile) {
        await this.click(page.getByRole("button", { name: "Contents" }));
        await this.click(page.getByRole("dialog").getByRole("link", { name }));
      } else {
        await this.click(
          page.getByRole("navigation", { name: "Contents" }).getByRole("link", { name }),
        );
      }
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
    const mobile = width < 700;

    test.beforeEach(async ({ page }) => {
      await page.goto("blueprint/");
      await expect(h1(page)).toHaveCount(1);
    });

    test("1 understand the value proposition", async ({ page }) => {
      const i = counter(page, mobile);
      await expect(h1(page)).toContainText(/AI agents/);
      await expect(page.getByRole("tablist")).toBeVisible();
      const tabs = page.getByRole("tablist").getByRole("tab");
      await i.click(tabs.nth(1));
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toContainText("Ticket Triager");
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("2 explore the agent catalog", async ({ page }) => {
      const i = counter(page, mobile);
      await i.click(main(page).getByRole("link", { name: "Browse the catalog" }));
      await expect(page).toHaveURL(/\/blueprint\/catalog\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("3 see a simulated agent demo", async ({ page }) => {
      const i = counter(page, mobile);
      await i.click(main(page).getByRole("link", { name: "Browse the catalog" }));
      await i.click(main(page).getByRole("link", { name: "Lead Qualifier" }));
      await i.click(page.getByRole("button", { name: "Run simulated demo" }));
      await expect(page.getByText(/Simulated run (started|complete)\./)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("4 find an industry", async ({ page }) => {
      const i = counter(page, mobile);
      await i.click(main(page).getByRole("link", { name: "Browse the catalog" }));
      await i.click(main(page).locator('a[href*="/blueprint/catalog/industries/healthcare"]'));
      await expect(page).toHaveURL(/\/catalog\/industries\/healthcare\/?$/);
      await expect(h1(page)).toHaveText(/Healthcare/);
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("5 read a case study", async ({ page }) => {
      const i = counter(page, mobile);
      await i.rail("Work");
      await i.click(main(page).locator('a[href*="/blueprint/work/"]').first());
      await expect(page).toHaveURL(/\/blueprint\/work\/[^/]+\/?$/);
      await expect(h1(page)).toBeVisible();
      await expect(main(page).locator("[data-illustrative]:visible").first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("6 estimate ROI", async ({ page }) => {
      const i = counter(page, mobile);
      await i.click(main(page).getByRole("link", { name: "Estimate your return" }));
      await expect(page).toHaveURL(/\/blueprint\/assess\/?$/);
      await expect(page.getByTestId("roi-formula")).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("7 understand the method", async ({ page }) => {
      const i = counter(page, mobile);
      await i.rail("Method");
      await expect(page).toHaveURL(/\/blueprint\/method\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("8 check credibility", async ({ page }) => {
      const i = counter(page, mobile);
      await i.rail("Work");
      await expect(page).toHaveURL(/\/blueprint\/work\/?(#.*)?$/);
      await expect(page.locator("#credibility")).toBeVisible();
      await expect(page.locator("#credibility [data-illustrative]:visible").first()).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("9 read insights", async ({ page }) => {
      const i = counter(page, mobile);
      await i.rail("Insights");
      await expect(page).toHaveURL(/\/blueprint\/insights\/?$/);
      await expect(h1(page)).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });

    test("10 start an assessment", async ({ page }) => {
      const i = counter(page, mobile);
      await i.click(main(page).getByRole("link", { name: "Estimate your return" }));
      await i.click(page.getByTestId("step-roi").getByRole("button", { name: /^Continue/ }));
      await expect(page.getByTestId("step-intake")).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: /intake/i })).toBeVisible();
      expect(i.count).toBeLessThanOrEqual(MAX);
    });
  });
}
