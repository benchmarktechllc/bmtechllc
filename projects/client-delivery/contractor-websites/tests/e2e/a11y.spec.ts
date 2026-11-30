import { test, expect } from "./fixtures";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import { errorSummary, formReady, submitButton } from "./helpers/forms";
import { expectDemoBanner } from "./helpers/labels";
import {
  INQUIRY_FORM,
  NOW,
  lightbox,
  pngFiles,
  resetButton,
  resultRegion,
} from "./helpers/marrow";
import { DEFAULT_RANGE, HANDOFF_QUERY } from "./helpers/marrow-data";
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

test.describe("accessibility: marrow states (axe, serious/critical)", () => {
  test("/marrow with the lightbox open", async ({ page }) => {
    await page.goto("/marrow");
    await expectDemoBanner(page);
    await expect(resetButton(page)).toBeEnabled();
    await page.getByRole("tabpanel").getByRole("button").first().click();
    await expect(lightbox(page)).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  test("/marrow/estimate with a result", async ({ page }) => {
    await page.goto("/marrow/estimate");
    await expectDemoBanner(page);
    await expect(resultRegion(page)).toContainText(DEFAULT_RANGE);
    await expectNoSeriousA11yViolations(page);
  });

  test("/marrow/consult with photo previews and the error summary", async ({
    page,
  }) => {
    await page.clock.setFixedTime(NOW);
    await page.goto(`/marrow/consult?${HANDOFF_QUERY}`);
    await expectDemoBanner(page);
    const f = await formReady(page, INQUIRY_FORM);
    await f
      .getByLabel("Photos", { exact: true })
      .setInputFiles(pngFiles(["kitchen.png", "bath.png"]));
    await expect(f.locator('img[src^="blob:"]')).toHaveCount(2);
    await submitButton(f).click();
    await expect(errorSummary(page)).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });
});
