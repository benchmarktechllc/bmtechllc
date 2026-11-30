import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { SITES, TOKENS, fontKey } from "./helpers/sites";

async function tokens(
  page: Page,
  siteId: string,
): Promise<Record<string, string>> {
  return page
    .locator(`[data-theme="${siteId}"]`)
    .first()
    .evaluate(
      (el, names) => {
        const cs = getComputedStyle(el);
        return Object.fromEntries(
          names.map((n) => [n, cs.getPropertyValue(n).trim()]),
        );
      },
      [...TOKENS],
    );
}

async function family(page: Page, selector: string): Promise<string> {
  return fontKey(
    await page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily),
  );
}

test.describe("site themes", () => {
  for (const site of SITES) {
    test.describe(site.id, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(site.path);
      });

      test("home sits inside its data-theme with banner and h1", async ({
        page,
      }) => {
        const root = page.locator(`[data-theme="${site.id}"]`);
        await expect(root).toHaveCount(1);
        await expect(
          root.getByRole("region", { name: "Demo banner" }),
        ).toBeVisible();
        const h1 = root.getByRole("main").getByRole("heading", { level: 1 });
        // Halvorsen's, Marrow's and Vance's h1 carry the brand (visually hidden) plus the hero headline lines.
        if (
          site.id === "halvorsen" ||
          site.id === "vance" ||
          site.id === "marrow"
        )
          await expect(h1).toContainText(site.brand);
        else await expect(h1).toHaveText(site.brand);
      });

      test("all 14 tokens resolve to non-empty values", async ({ page }) => {
        const t = await tokens(page, site.id);
        for (const name of TOKENS) expect(t[name], name).not.toBe("");
      });

      test("radius token matches the spec", async ({ page }) => {
        const t = await tokens(page, site.id);
        expect(parseFloat(t["--radius"])).toBe(site.radiusPx);
      });

      test("h1 uses the display font and the first main paragraph the body font", async ({
        page,
      }) => {
        const h1 = await family(page, `[data-theme="${site.id}"] main h1`);
        const body = await family(page, `[data-theme="${site.id}"] main p`);
        expect(h1).toContain(site.displayFont);
        expect(body).toContain(site.bodyFont);
        // barlow vs barlow condensed: the body must not be the display face.
        expect(body).not.toContain(site.displayFont);
      });
    });
  }

  test("accents and display fonts are pairwise distinct across sites", async ({
    page,
  }) => {
    const accents: string[] = [];
    const fonts: string[] = [];
    for (const site of SITES) {
      await page.goto(site.path);
      accents.push((await tokens(page, site.id))["--accent"].toLowerCase());
      fonts.push(await family(page, `[data-theme="${site.id}"] main h1`));
    }
    expect(new Set(accents).size).toBe(SITES.length);
    expect(new Set(fonts).size).toBe(SITES.length);
  });

  test("each showcase card previews its site's accent and display font", async ({
    page,
  }) => {
    const siteAccent: Record<string, string> = {};
    for (const site of SITES) {
      await page.goto(site.path);
      siteAccent[site.id] = (await tokens(page, site.id))["--accent"];
    }
    await page.goto("/");
    for (const site of SITES) {
      const cardRoot = `[data-theme="${site.id}"]`;
      expect((await tokens(page, site.id))["--accent"]).toBe(
        siteAccent[site.id],
      );
      const h2 = await family(page, `${cardRoot} article h2`);
      expect(h2, `${site.id} card heading font`).toContain(site.displayFont);
    }
  });

  test("OS dark mode does not change the showcase background", async ({
    page,
  }) => {
    await page.goto("/");
    const bg = () =>
      page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const light = await bg();
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await bg()).toBe(light);
  });
});
