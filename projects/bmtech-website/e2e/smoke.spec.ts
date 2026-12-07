import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

// Relative paths (no leading slash) so they resolve under both baseURLs.
const routes = ["", "blueprint/", "control-room/"];

for (const route of routes) {
  test.describe(`route "/${route}"`, () => {
    test("loads with exactly one visible h1", async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.ok()).toBe(true);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("has no serious or critical axe violations", async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });

    test("stylesheets and scripts load without failures", async ({ page }) => {
      const failed: string[] = [];
      page.on("requestfailed", (r) => failed.push(`FAILED ${r.url()}`));
      page.on("response", (r) => {
        if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
      });
      await page.goto(route, { waitUntil: "networkidle" });
      const assets = await page.evaluate(() => ({
        css: document.querySelectorAll('link[rel="stylesheet"]').length,
        js: document.querySelectorAll("script[src]").length,
      }));
      expect(assets.css).toBeGreaterThan(0);
      expect(assets.js).toBeGreaterThan(0);
      expect(failed).toEqual([]);
    });
  });
}

test.describe("chooser links are basePath-aware", () => {
  const targets: ReadonlyArray<readonly [string, string]> = [
    ["blueprint/", "blueprint"],
    ["control-room/", "control-room"],
  ];
  for (const [rel, slug] of targets) {
    test(`navigates to ${slug}`, async ({ page, baseURL }, testInfo) => {
      if (!baseURL) throw new Error("Playwright baseURL is not configured");
      const expectedHref =
        testInfo.project.name === "subpath" ? `/preview/e2e/${slug}/` : `/${slug}/`;
      await page.goto("");
      const link = page.locator(`a[href="${expectedHref}"]`);
      await expect(link).toHaveCount(1);
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new URL(rel, baseURL).href);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });
  }
});
