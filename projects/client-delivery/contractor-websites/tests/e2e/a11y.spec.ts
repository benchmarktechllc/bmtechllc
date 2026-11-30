import { test } from "./fixtures";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import { expectDemoBanner } from "./helpers/labels";
import { PAGES } from "./helpers/sites";

test.describe("accessibility (axe, serious/critical)", () => {
  for (const route of PAGES) {
    test(`${route.path} has no serious or critical violations`, async ({
      page,
    }) => {
      await page.goto(route.path);
      // Scan the real page, not an error shell.
      await expectDemoBanner(page);
      await expectNoSeriousA11yViolations(page);
    });
  }
});
