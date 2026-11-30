import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { ROUTES, SITES } from "./helpers/sites";

test.describe("routes", () => {
  for (const route of ROUTES) {
    test(`${route.path} returns 200 and renders the demo banner`, async ({
      page,
    }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await expectDemoBanner(page);
    });

    test(`${route.path}: first Tab focuses "Back to showcase"`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      await page.keyboard.press("Tab");
      await expect(
        page
          .getByRole("region", { name: "Demo banner" })
          .getByRole("link", { name: "Back to showcase" }),
      ).toBeFocused();
    });
  }

  for (const site of SITES) {
    test(`${site.id}: "Back to showcase" returns to / with five cards`, async ({
      page,
    }) => {
      await page.goto(site.path);
      await page
        .getByRole("region", { name: "Demo banner" })
        .getByRole("link", { name: "Back to showcase" })
        .click();
      await expect(page).toHaveURL(/\/$/);
      await expect(
        page.getByRole("list", { name: "Demo sites" }).getByRole("article"),
      ).toHaveCount(5);
    });
  }
});
