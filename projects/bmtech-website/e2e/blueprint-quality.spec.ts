import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

/* Slice 11 quality sweep over every Blueprint route (same list as lighthouserc.json). Root project only. */

const ROUTES = [
  "blueprint/",
  "blueprint/catalog/",
  "blueprint/catalog/agents/lead-qualifier/",
  "blueprint/catalog/industries/healthcare/",
  "blueprint/method/",
  "blueprint/work/",
  "blueprint/work/calmer-support-queue/",
  "blueprint/insights/",
  "blueprint/insights/guardrails-that-help/",
  "blueprint/assess/",
  "blueprint/nope/", // renders the Blueprint 404 page
];
const NOT_FOUND = "blueprint/nope/";
const WIDTHS: [number, number][] = [
  [360, 740],
  [768, 1024],
  [1280, 800],
];
const slug = (r: string) => r.replace(/\/$/, "").replace(/\//g, "_");

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "root", "root project only");
});

for (const [w, h] of WIDTHS) {
  test.describe(`quality at ${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });
    for (const route of ROUTES) {
      test(`${route}`, async ({ page }) => {
        const res = await page.goto(route);
        if (route === NOT_FOUND) {
          expect(res?.status()).toBe(404);
          await expect(page.locator("h1:visible")).toHaveText("Page not found");
        } else expect(res?.status()).toBe(200);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
        await page.screenshot({
          path: `e2e-screenshots/${w}/${slug(route)}.png`,
          fullPage: true,
        });
        const o = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
        }));
        expect(o.sw, "horizontal overflow").toBeLessThanOrEqual(o.iw);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      });
    }
  });
}
