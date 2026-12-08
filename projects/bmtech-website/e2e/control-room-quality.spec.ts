import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

/* Slice 15 quality sweep over the chooser and every Control Room route. Root project only. */

const ROUTES = [
  "", // chooser
  "control-room/",
  "control-room/agents/",
  "control-room/agents/lead-qualifier/",
  "control-room/missions/",
  "control-room/missions/advisory-proposal-drafting/",
  "control-room/protocol/",
  "control-room/intel/",
  "control-room/intel/guardrails-that-help/",
  "control-room/deploy/",
  "control-room/nope/", // renders the Control Room 404 page
];
const NOT_FOUND = "control-room/nope/";
const WIDTHS: [number, number][] = [
  [360, 740],
  [768, 1024],
  [1280, 800],
];
const slug = (r: string) => r.replace(/\/$/, "").replace(/\//g, "_") || "chooser";

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "root", "root project only");
});
test.use({ reducedMotion: "reduce" });

for (const [w, h] of WIDTHS) {
  test.describe(`control room quality at ${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });
    for (const route of ROUTES) {
      test(`${route || "chooser /"}`, async ({ page }) => {
        const res = await page.goto(route);
        if (route === NOT_FOUND) {
          expect(res?.status()).toBe(404);
          await expect(page.locator("h1:visible")).toHaveText(/page not found/i);
        } else expect(res?.status()).toBe(200);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
        await page.screenshot({
          path: `e2e-screenshots/cr-${w}/${slug(route)}.png`,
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
