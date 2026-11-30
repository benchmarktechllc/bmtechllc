import { test, expect } from "./fixtures";
import { loadShowcaseCards } from "./helpers/cards";
import { SITES } from "./helpers/sites";

const FICTIONAL =
  "All companies, people, projects, reviews and numbers in these demos are fictional.";

test.describe("showcase /", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("header reads 'Contractor website demos · BMTech'", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Contractor website demos · BMTech",
    );
  });

  test("shows five cards in build order", async ({ page }) => {
    const cards = page
      .getByRole("list", { name: "Demo sites" })
      .getByRole("article");
    await expect(cards).toHaveCount(5);
    await expect(cards.getByRole("heading", { level: 2 })).toHaveText(
      SITES.map((s) => s.brand),
    );
  });

  for (const site of SITES) {
    test.describe(site.id, () => {
      const card = (page: import("@playwright/test").Page) =>
        page
          .getByRole("list", { name: "Demo sites" })
          .getByRole("article")
          .filter({
            has: page.getByRole("heading", {
              level: 2,
              name: site.brand,
              exact: true,
            }),
          });

      test("card is rendered inside its own data-theme", async ({ page }) => {
        await expect(
          card(page).locator("xpath=ancestor-or-self::*[@data-theme][1]"),
        ).toHaveAttribute("data-theme", site.id);
      });

      test("card shows type tag, style name and exactly three features", async ({
        page,
      }) => {
        const data = (await loadShowcaseCards()).find(
          (c) => c.site === site.id,
        )!;
        const c = card(page);
        await expect(c.getByText(data.typeTag, { exact: true })).toBeVisible();
        await expect(
          c.getByText(data.styleName, { exact: true }),
        ).toBeVisible();
        const items = c.getByRole("listitem");
        await expect(items).toHaveCount(3);
        await expect(items).toHaveText(data.features);
      });

      test("'Open demo' link goes to the site", async ({ page }) => {
        const link = card(page).getByRole("link", { name: /^Open demo/ });
        await expect(link).toHaveAttribute("href", site.path);
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${site.path}$`));
        await expect(
          page.getByRole("heading", { level: 1, name: site.brand }),
        ).toBeVisible();
      });
    });
  }

  test("footer carries the fictional-content notice", async ({ page }) => {
    await expect(page.getByRole("contentinfo")).toContainText(FICTIONAL);
  });
});
