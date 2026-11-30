import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { lightbox, resetButton, tab, tablist } from "./helpers/marrow";
import { loadMarrow } from "./helpers/marrow-data";

async function open(page: Page) {
  await page.goto("/marrow");
  await expectDemoBanner(page);
  // The enabled Reset button shows the page has hydrated, so clicks and keys take effect.
  await expect(resetButton(page)).toBeEnabled();
  await expect(tablist(page)).toBeVisible();
  return loadMarrow();
}

const thumb = (page: Page, alt: string) =>
  page.getByRole("button", { name: alt, exact: true });

test.describe("marrow gallery tabs", () => {
  test("has Kitchens, Bathrooms and Inspiration tabs with Kitchens selected by default", async ({
    page,
  }) => {
    await open(page);
    await expect(tablist(page).getByRole("tab")).toHaveText([
      "Kitchens",
      "Bathrooms",
      "Inspiration",
    ]);
    await expect(tab(page, "Kitchens")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(tab(page, "Bathrooms")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(tab(page, "Inspiration")).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  test("shows 2 Kitchens photos, 1 Bathrooms photo and 1 Inspiration photo (4 in all)", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    expect(gallery.map((t) => t.items.length)).toEqual([2, 1, 1]);
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("button")).toHaveCount(2);
    for (const item of gallery[0].items) {
      await expect(thumb(page, item.image.alt)).toBeVisible();
    }
    await tab(page, "Bathrooms").click();
    await expect(panel.getByRole("button")).toHaveCount(1);
    await expect(thumb(page, gallery[1].items[0].image.alt)).toBeVisible();
    await tab(page, "Inspiration").click();
    await expect(panel.getByRole("button")).toHaveCount(1);
    await expect(thumb(page, gallery[2].items[0].image.alt)).toBeVisible();
  });

  test("clicking Bathrooms selects it and swaps the photos", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    await tab(page, "Bathrooms").click();
    await expect(tab(page, "Bathrooms")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(tab(page, "Kitchens")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(thumb(page, gallery[0].items[0].image.alt)).toBeHidden();
    await expect(thumb(page, gallery[1].items[0].image.alt)).toBeVisible();
  });

  test("arrow keys on the tablist move focus and select the neighbouring tab", async ({
    page,
  }) => {
    await open(page);
    await tab(page, "Kitchens").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Bathrooms")).toBeFocused();
    await expect(tab(page, "Bathrooms")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Inspiration")).toBeFocused();
    await expect(tab(page, "Inspiration")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowLeft");
    await expect(tab(page, "Bathrooms")).toBeFocused();
    await expect(tab(page, "Bathrooms")).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("only the selected tab is in the tab order", async ({ page }) => {
    await open(page);
    await expect(tab(page, "Kitchens")).toHaveAttribute("tabindex", "0");
    await expect(tab(page, "Bathrooms")).toHaveAttribute("tabindex", "-1");
  });
});

test.describe("marrow gallery lightbox", () => {
  test("a thumbnail opens the Photo viewer on '1 of 2' with its caption", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    await thumb(page, gallery[0].items[0].image.alt).click();
    const box = lightbox(page);
    await expect(box).toBeVisible();
    await expect(box).toContainText("1 of 2");
    await expect(box).toContainText(gallery[0].items[0].caption);
    await expect(
      box.getByRole("img", { name: gallery[0].items[0].image.alt }),
    ).toBeVisible();
  });

  test("ArrowRight shows '2 of 2' and its caption; ArrowLeft from the first wraps to the last", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    const [first, second] = gallery[0].items;
    await thumb(page, first.image.alt).click();
    const box = lightbox(page);
    await expect(box).toContainText("1 of 2");
    await page.keyboard.press("ArrowRight");
    await expect(box).toContainText("2 of 2");
    await expect(box).toContainText(second.caption);
    await page.keyboard.press("ArrowRight");
    await expect(box).toContainText("1 of 2");
    await page.keyboard.press("ArrowLeft");
    await expect(box).toContainText("2 of 2");
    await expect(box).toContainText(second.caption);
  });

  test("the Next photo and Previous photo buttons navigate and wrap", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    await thumb(page, gallery[0].items[0].image.alt).click();
    const box = lightbox(page);
    await box.getByRole("button", { name: "Next photo" }).click();
    await expect(box).toContainText("2 of 2");
    await box.getByRole("button", { name: "Next photo" }).click();
    await expect(box).toContainText("1 of 2");
    await box.getByRole("button", { name: "Previous photo" }).click();
    await expect(box).toContainText("2 of 2");
  });

  test("Escape closes the viewer and returns focus to the thumbnail that opened it", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    const opener = thumb(page, gallery[0].items[1].image.alt);
    await opener.click();
    await expect(lightbox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(lightbox(page)).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("the Close button closes the viewer and returns focus", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    const opener = thumb(page, gallery[0].items[0].image.alt);
    await opener.click();
    await lightbox(page).getByRole("button", { name: "Close" }).click();
    await expect(lightbox(page)).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("arrow keys inside the viewer do not change the selected tab", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    await thumb(page, gallery[0].items[0].image.alt).click();
    await expect(lightbox(page)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect(lightbox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tab(page, "Kitchens")).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("a single-photo tab shows '1 of 1' and arrows stay on that photo", async ({
    page,
  }) => {
    const { gallery } = await open(page);
    await tab(page, "Bathrooms").click();
    await thumb(page, gallery[1].items[0].image.alt).click();
    const box = lightbox(page);
    await expect(box).toContainText("1 of 1");
    await page.keyboard.press("ArrowRight");
    await expect(box).toContainText("1 of 1");
    await expect(box).toContainText(gallery[1].items[0].caption);
  });

  test("navigation stays within the current tab", async ({ page }) => {
    const { gallery } = await open(page);
    await tab(page, "Inspiration").click();
    await thumb(page, gallery[2].items[0].image.alt).click();
    const box = lightbox(page);
    await expect(box).toContainText("1 of 1");
    await expect(box).not.toContainText(gallery[0].items[0].caption);
  });
});
