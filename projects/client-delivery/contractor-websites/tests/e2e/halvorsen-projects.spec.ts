import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { KESTREL, loadProjects } from "./helpers/halvorsen-data";
import { expectDemoBanner } from "./helpers/labels";

const items = (page: Page) =>
  page.getByRole("list", { name: "Projects" }).getByRole("listitem");
const select = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true });

async function hydrated(page: Page): Promise<void> {
  await expect(select(page, "Sector")).toBeEnabled();
}

test.describe("halvorsen projects: filters and grid", () => {
  test("shows the banner, 12 projects and four labelled filters", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await expectDemoBanner(page);
    await hydrated(page);
    await expect(items(page)).toHaveCount(12);
    await expect(page.getByText("Showing 12 of 12 projects")).toBeVisible();
    for (const name of ["Sector", "Borough", "Year", "Value band"]) {
      await expect(select(page, name)).toBeVisible();
    }
  });

  test("filters appear in the order sector, borough, year, value band", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    const labels = await page
      .locator("select")
      .evaluateAll((els) =>
        els.map(
          (el) =>
            (el as HTMLSelectElement).labels?.[0]?.textContent?.trim() ?? "",
        ),
      );
    expect(labels.slice(0, 4)).toEqual([
      "Sector",
      "Borough",
      "Year",
      "Value band",
    ]);
  });

  test("value band options are ordered by amount", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    const values = await select(page, "Value band")
      .locator("option")
      .evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    expect(values).toEqual(["", "under-25m", "25m-75m", "75m-150m", "150m"]);
  });

  test("Healthcare + Brooklyn updates URL, grid and count", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await select(page, "Sector").selectOption("healthcare");
    await select(page, "Borough").selectOption("brooklyn");
    await expect(page).toHaveURL(
      /\/halvorsen\/projects\?sector=healthcare&borough=brooklyn$/,
    );
    await expect(items(page)).toHaveCount(2);
    await expect(page.getByText("Showing 2 of 12 projects")).toBeVisible();
  });

  test("adding year 2024 leaves only Kestrel Point", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await select(page, "Sector").selectOption("healthcare");
    await select(page, "Borough").selectOption("brooklyn");
    await select(page, "Year").selectOption("2024");
    await expect(items(page)).toHaveCount(1);
    await expect(
      items(page).first().locator(`[data-card-id="${KESTREL.id}"]`),
    ).toBeVisible();
  });

  test("value band $150M+ leaves 2 projects", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await select(page, "Value band").selectOption("150m");
    await expect(items(page)).toHaveCount(2);
  });

  test("Cultural + Bronx shows the empty state and Clear filters resets", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await select(page, "Sector").selectOption("cultural");
    await select(page, "Borough").selectOption("bronx");
    await expect(items(page)).toHaveCount(0);
    await expect(page.getByText("Showing 0 of 12 projects")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/halvorsen\/projects$/);
    await expect(items(page)).toHaveCount(12);
  });

  test("a deep link preselects the filters", async ({ page }) => {
    await page.goto("/halvorsen/projects?sector=healthcare&borough=brooklyn");
    await hydrated(page);
    await expect(select(page, "Sector")).toHaveValue("healthcare");
    await expect(select(page, "Borough")).toHaveValue("brooklyn");
    await expect(items(page)).toHaveCount(2);
  });

  test("an invalid deep link is ignored", async ({ page }) => {
    await page.goto("/halvorsen/projects?sector=pools&year=abc");
    await hydrated(page);
    await expect(items(page)).toHaveCount(12);
    await expect(select(page, "Sector")).toHaveValue("");
    await expect(select(page, "Year")).toHaveValue("");
  });

  test("changing a filter adds no history entry", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    const before = await page.evaluate(() => history.length);
    await select(page, "Sector").selectOption("education");
    await expect(page).toHaveURL(/sector=education/);
    await select(page, "Borough").selectOption("queens");
    await expect(page).toHaveURL(/borough=queens/);
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("every card shows its title and the case-study projects link to them", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    for (const p of loadProjects()) {
      await expect(
        page.locator(`[data-card-id="${p.id}"]`).getByText(p.title).first(),
        p.title,
      ).toBeVisible();
    }
    await expect(
      page
        .getByRole("list", { name: "Projects" })
        .locator('a[href^="/halvorsen/case-studies/"]'),
    ).toHaveCount(2);
    await expect(
      page.locator(
        `[data-card-id="${KESTREL.id}"] a[href="/halvorsen/case-studies/${KESTREL.slug}"]`,
      ),
    ).toBeVisible();
  });

  test('a card\'s show-on-map button visibly reads "Show on map" with spaces', async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    const first = loadProjects()[0];
    const button = page
      .locator(`[data-card-id="${first.id}"]`)
      .getByRole("button", { name: `Show ${first.title} on map` });
    await expect(button).toBeVisible();
    // Rendered words only: skip visually hidden text (the title), then measure the gaps.
    const words = await button.evaluate((btn) => {
      const out: { word: string; left: number; right: number }[] = [];
      const walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const parent = n.parentElement;
        if (!parent) continue;
        const box = parent.getBoundingClientRect();
        if (box.width <= 2 || box.height <= 2) continue;
        const text = n.textContent ?? "";
        for (const m of text.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const r = range.getBoundingClientRect();
          out.push({ word: m[0], left: r.left, right: r.right });
        }
      }
      return out;
    });
    expect(words.map((w) => w.word)).toEqual(["Show", "on", "map"]);
    for (let i = 1; i < words.length; i++) {
      expect(
        words[i].left - words[i - 1].right,
        `gap before "${words[i].word}"`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  test("keyboard order: after the filters, Tab reaches the first card before any map control", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop keyboard order");
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await expect(page.locator(".leaflet-marker-icon[data-pin-id]")).toHaveCount(
      12,
    );
    await select(page, "Value band").focus();
    let first: "card" | "map" | "other" = "other";
    let cardId = "";
    for (let i = 0; i < 8 && first === "other"; i++) {
      await page.keyboard.press("Tab");
      const hit = await page.evaluate(() => {
        const el = document.activeElement;
        const card = el?.closest("[data-card-id]");
        if (card)
          return { kind: "card", id: card.getAttribute("data-card-id") ?? "" };
        if (el?.closest(".leaflet-container, [aria-label='Project map']"))
          return { kind: "map", id: "" };
        return { kind: "other", id: "" };
      });
      first = hit.kind as "card" | "map" | "other";
      cardId = hit.id;
    }
    expect(first).toBe("card");
    expect(cardId).toBe(loadProjects()[0].id);
  });

  test("renders the Project map region with a Leaflet container", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    await hydrated(page);
    await expect(
      page.getByRole("region", { name: "Project map" }),
    ).toBeVisible();
    await expect(page.locator(".leaflet-container")).toBeVisible();
  });
});
