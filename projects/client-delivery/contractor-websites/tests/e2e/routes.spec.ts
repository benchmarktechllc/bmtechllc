import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { PAGES, SITES } from "./helpers/sites";

test.describe("routes", () => {
  for (const route of PAGES) {
    test(`${route.path} returns 200 and renders the demo banner`, async ({
      page,
    }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await expectDemoBanner(page);
    });

    // Vance, Halvorsen and Marrow routes render the skip link before the banner, so it takes the first Tab.
    const isVance =
      route.path.startsWith("/vance") ||
      route.path.startsWith("/halvorsen") ||
      route.path.startsWith("/marrow");
    const firstStop = isVance ? "Skip to content" : "Back to showcase";
    test(`${route.path}: first Tab focuses "${firstStop}"`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      await page.keyboard.press("Tab");
      const target = isVance
        ? page.getByRole("link", { name: "Skip to content" })
        : page
            .getByRole("region", { name: "Demo banner" })
            .getByRole("link", { name: "Back to showcase" });
      await expect(target).toBeFocused();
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
