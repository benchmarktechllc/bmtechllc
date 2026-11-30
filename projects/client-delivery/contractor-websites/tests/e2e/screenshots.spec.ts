import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { ROUTES } from "./helpers/sites";

// Run with `npm run screenshots`. Output is gitignored.
for (const route of ROUTES) {
  test(
    `screenshot ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-0/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}

// Slice 1: Teodor Vance. Dates are pinned so the booking calendar is stable.
const SLICE_1 = [
  { name: "vance-home", path: "/vance" },
  { name: "vance-filtered", path: "/vance?category=kitchens" },
  { name: "vance-book", path: "/vance/book" },
  { name: "vance-print", path: "/vance/portfolio/print" },
];
for (const route of SLICE_1) {
  test(
    `screenshot slice 1 ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
      await page.goto(route.path);
      await expectDemoBanner(page);
      if (route.name === "vance-book") {
        await expect(
          page.getByRole("button", { name: "Thu, Dec 10 at 10:00" }),
        ).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-1/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}
