import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import {
  ACCENT_FG_RGB,
  ACCENT_RGB,
  header,
  resetButton,
} from "./helpers/marrow";
import { loadMarrow } from "./helpers/marrow-data";
import { SITES } from "./helpers/sites";

const BRAND = SITES[2].brand;

/** The solid accent panel that holds the h1 (class `bg-accent` per the plan). */
const panelOf = (h1: import("@playwright/test").Locator) =>
  h1.locator(
    "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' bg-accent ')][1]",
  );

test.describe("marrow home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/marrow");
    await expectDemoBanner(page);
  });

  test("the h1 carries the brand (screen readers) and every headline line", async ({
    page,
  }) => {
    const { home } = await loadMarrow();
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    await expect(h1).toContainText(BRAND);
    for (const line of home.hero.headline) await expect(h1).toContainText(line);
  });

  test("the brand name is not translatable", async ({ page }) => {
    await expect(
      page.locator('[translate="no"]').filter({ hasText: BRAND }).first(),
    ).toBeAttached();
  });

  test("the hero photo is a full-bleed image with its alt text", async ({
    page,
  }) => {
    const { home } = await loadMarrow();
    const media = page.locator("[data-hero-media]");
    await expect(media).toHaveCount(1);
    const img = media.getByRole("img", { name: home.hero.image.alt });
    await expect(img).toBeVisible();
    const box = await img.boundingBox();
    expect(box, "hero image box").not.toBeNull();
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(box!.x, "left edge").toBeLessThanOrEqual(1);
    expect(box!.x + box!.width, "right edge").toBeGreaterThanOrEqual(
      clientWidth - 1,
    );
  });

  test("the scrim is aria-hidden and the hero media is present once", async ({
    page,
  }) => {
    const scrim = page.locator("[data-hero-scrim]");
    await expect(scrim).toHaveCount(1);
    await expect(scrim).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("[data-hero-media]")).toHaveCount(1);
  });

  test("the headline panel is a solid accent fill with accent-fg text and no muted subhead", async ({
    page,
  }) => {
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    const panel = panelOf(h1);
    await expect(panel).toHaveCount(1);
    await expect(panel).toHaveCSS("background-color", ACCENT_RGB);
    await expect(h1).toHaveCSS("color", ACCENT_FG_RGB);
    const { home } = await loadMarrow();
    await expect(panel.getByText(home.hero.subhead)).toHaveCSS(
      "color",
      ACCENT_FG_RGB,
    );
  });

  test("the header is a solid accent bar with the nav and a Book a consultation CTA", async ({
    page,
  }) => {
    const bar = header(page);
    await expect(bar).toBeVisible();
    await expect(bar).toHaveCSS("background-color", ACCENT_RGB);
    await expect(
      bar.getByRole("link", { name: "Before & after", exact: true }),
    ).toHaveAttribute("href", /#before-after$/);
    await expect(
      bar.getByRole("link", { name: "Gallery", exact: true }),
    ).toHaveAttribute("href", /#gallery$/);
    await expect(
      bar.getByRole("link", { name: "Estimate", exact: true }),
    ).toHaveAttribute("href", "/marrow/estimate");
    const cta = bar.getByRole("link", {
      name: "Book a consultation",
      exact: true,
    });
    await expect(cta).toHaveAttribute("href", "/marrow/consult");
    await expect(cta).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(cta).not.toHaveCSS("border-top-width", "0px");
  });

  test('"Estimate your renovation" is accent-filled and links to the estimator', async ({
    page,
  }) => {
    const link = page
      .getByRole("main")
      .getByRole("link", { name: "Estimate your renovation", exact: true })
      .first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/marrow/estimate");
    await expect(link).toHaveCSS("background-color", ACCENT_RGB);
  });

  test('the hero "Book a consultation" is outlined and links to the consult page', async ({
    page,
  }) => {
    const link = page
      .getByRole("main")
      .getByRole("link", { name: "Book a consultation", exact: true })
      .first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/marrow/consult");
    await expect(link).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(link).not.toHaveCSS("border-top-width", "0px");
  });

  test("the hero has no slide dots and no motion", async ({ page }) => {
    await expect(page.getByRole("tablist", { name: /slide/i })).toHaveCount(0);
    await expect(
      page.locator("[data-hero-media]").locator("[data-hero-dot]"),
    ).toHaveCount(0);
  });

  test("has the before-and-after section with two sliders, the gallery, 3 testimonials and a CTA band", async ({
    page,
  }) => {
    const { testimonials } = await loadMarrow();
    await expect(page.locator("#before-after")).toHaveCount(1);
    await expect(page.locator("#before-after").getByRole("slider")).toHaveCount(
      2,
    );
    await expect(page.locator("#gallery")).toHaveCount(1);
    await expect(
      page.locator("#gallery").getByRole("tablist", {
        name: "Gallery categories",
      }),
    ).toBeVisible();
    expect(testimonials).toHaveLength(3);
    for (const t of testimonials) {
      await expect(page.getByText(t.quote).first(), t.author).toBeVisible();
    }
    // The CTA band is the last section in main and leads to the consult page.
    await expect(
      page.getByRole("main").locator('a[href="/marrow/consult"]').last(),
    ).toBeVisible();
  });

  test("the before-and-after section is not labelled simulated", async ({
    page,
  }) => {
    await expect(
      page.locator("#before-after").getByText("Simulated", { exact: true }),
    ).toHaveCount(0);
  });

  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    await expect(resetButton(page)).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("the footer carries the fictional-content notice", async ({ page }) => {
    await expect(page.getByRole("contentinfo")).toContainText(
      "All companies, people, projects, reviews and numbers in these demos are fictional.",
    );
  });
});

test.describe("marrow home (desktop layout)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await page.goto("/marrow");
  });

  test("the headline panel overlaps the photo's bottom edge and covers the right part of the width", async ({
    page,
  }) => {
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const panelBox = await panelOf(h1).boundingBox();
    const mediaBox = await page.locator("[data-hero-media]").boundingBox();
    expect(panelBox, "panel box").not.toBeNull();
    expect(mediaBox, "media box").not.toBeNull();
    const mediaBottom = mediaBox!.y + mediaBox!.height;
    expect(panelBox!.y, "panel starts inside the photo").toBeLessThan(
      mediaBottom,
    );
    expect(
      panelBox!.y + panelBox!.height,
      "panel ends below the photo",
    ).toBeGreaterThan(mediaBottom);
    const vw = page.viewportSize()!.width;
    expect(panelBox!.width / vw, "panel share of the width").toBeGreaterThan(
      0.5,
    );
    expect(panelBox!.width / vw, "panel share of the width").toBeLessThan(0.8);
    expect(panelBox!.x, "panel is on the right").toBeGreaterThan(vw * 0.2);
  });

  test("the headline text is right-aligned", async ({ page }) => {
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    const align = await h1.evaluate((el) => getComputedStyle(el).textAlign);
    expect(align).toMatch(/^(right|end)$/);
  });
});
