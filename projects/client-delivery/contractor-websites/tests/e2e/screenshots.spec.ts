import { test } from "./fixtures";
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
