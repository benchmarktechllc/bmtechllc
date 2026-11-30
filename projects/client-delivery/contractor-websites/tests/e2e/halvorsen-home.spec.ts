import { test, expect } from "./fixtures";
import {
  KESTREL,
  loadHome,
  loadProjects,
  loadTestimonials,
} from "./helpers/halvorsen-data";
import { expectDemoBanner } from "./helpers/labels";

/** --accent #24221e and --muted #5c5850 (Slice 2b tokens) as computed rgb(). */
const ACCENT_RGB = "rgb(36, 34, 30)";
const MUTED_RGB = "rgb(92, 88, 80)";

test.describe("halvorsen home (desktop layout)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await page.goto("/halvorsen");
  });

  test("the h1 right edge is within 58% of the viewport width", async ({
    page,
  }) => {
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const box = await h1.boundingBox();
    expect(box, "h1 box").not.toBeNull();
    const width = page.viewportSize()!.width;
    expect(box!.x + box!.width).toBeLessThanOrEqual(width * 0.58);
  });
});

test.describe("halvorsen home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/halvorsen");
    await expectDemoBanner(page);
  });

  test("the h1 shows all three headline lines", async ({ page }) => {
    const { headline } = loadHome().hero;
    expect(headline).toHaveLength(3);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    for (const line of headline) await expect(h1).toContainText(line);
    await expect(page.locator("[data-hero-line]")).toHaveCount(3);
  });

  test("the brand name is not translatable", async ({ page }) => {
    await expect(
      page
        .locator('[translate="no"]')
        .filter({ hasText: "Halvorsen Pierce Construction" })
        .first(),
    ).toBeVisible();
  });

  test("the stats band shows 4 stats including 2.4M sq ft delivered", async ({
    page,
  }) => {
    const { stats } = loadHome();
    expect(stats).toHaveLength(4);
    const main = page.getByRole("main");
    for (const s of stats) {
      await expect(
        main.getByText(s.value, { exact: true }).first(),
        s.value,
      ).toBeVisible();
      await expect(
        main.getByText(s.label, { exact: true }).first(),
        s.label,
      ).toBeVisible();
    }
    await expect(main.getByText("2.4M", { exact: true }).first()).toBeVisible();
    await expect(
      main.getByText("sq ft delivered", { exact: true }).first(),
    ).toBeVisible();
  });

  test("lists the 4 services", async ({ page }) => {
    const { services } = loadHome();
    expect(services).toHaveLength(4);
    for (const s of services) {
      await expect(
        page.getByRole("main").getByText(s.title, { exact: true }).first(),
        s.title,
      ).toBeVisible();
    }
  });

  test("features 3 projects and Kestrel links to its case study", async ({
    page,
  }) => {
    const { featuredProjectIds } = loadHome();
    expect(featuredProjectIds).toHaveLength(3);
    const projects = loadProjects();
    for (const id of featuredProjectIds) {
      const p = projects.find((x) => x.id === id);
      expect(p, id).toBeDefined();
      await expect(
        page.getByRole("main").getByText(p!.title, { exact: true }).first(),
        p!.title,
      ).toBeVisible();
    }
    await expect(
      page
        .getByRole("main")
        .locator(`a[href="/halvorsen/case-studies/${KESTREL.slug}"]`)
        .first(),
    ).toBeVisible();
  });

  test("shows 3 client testimonials", async ({ page }) => {
    const items = loadTestimonials();
    expect(items).toHaveLength(3);
    for (const t of items) {
      await expect(
        page.getByText(t.quote).first(),
        `quote by ${t.author}`,
      ).toBeVisible();
      await expect(
        page.getByText(t.author).first(),
        `author ${t.author}`,
      ).toBeVisible();
    }
  });

  test("calls to action go to the RFP and subcontractor forms", async ({
    page,
  }) => {
    const main = page.getByRole("main");
    await expect(
      main.locator('a[href="/halvorsen/rfp"]').first(),
    ).toBeVisible();
    await expect(
      main.locator('a[href="/halvorsen/subcontractors"]').first(),
    ).toBeVisible();
    await main.locator('a[href="/halvorsen/rfp"]').first().click();
    await expect(page).toHaveURL(/\/halvorsen\/rfp$/);
  });

  test("the header nav links to Projects, RFP and Subcontractors", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    await expect(
      header.getByRole("link", { name: "Projects", exact: true }),
    ).toHaveAttribute("href", "/halvorsen/projects");
    await expect(
      header.getByRole("link", { name: "RFP", exact: true }),
    ).toHaveAttribute("href", "/halvorsen/rfp");
    await expect(
      header.getByRole("link", { name: "Subcontractors", exact: true }),
    ).toHaveAttribute("href", "/halvorsen/subcontractors");
  });

  test("the eyebrow is uppercase with letter-spacing of at least 0.1em", async ({
    page,
  }) => {
    const eyebrow = page
      .getByRole("main")
      .getByText(loadHome().hero.eyebrow, { exact: true });
    await expect(eyebrow).toBeVisible();
    await expect(eyebrow).toHaveCSS("text-transform", "uppercase");
    const ratio = await eyebrow.evaluate((el) => {
      const cs = getComputedStyle(el);
      return parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
    });
    expect(ratio, "letter-spacing in em").toBeGreaterThanOrEqual(0.1);
  });

  test('"View projects" is accent-filled and links to the projects page', async ({
    page,
  }) => {
    const link = page
      .getByRole("main")
      .getByRole("link", { name: "View projects", exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/halvorsen/projects");
    await expect(link).toHaveCSS("background-color", ACCENT_RGB);
  });

  test('"Request a proposal" is outlined (transparent fill, visible border) and links to the RFP', async ({
    page,
  }) => {
    const link = page
      .getByRole("main")
      .getByRole("link", { name: "Request a proposal", exact: true })
      .first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/halvorsen/rfp");
    await expect(link).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(link).not.toHaveCSS("border-top-width", "0px");
    await expect(link).not.toHaveCSS("border-top-style", "none");
  });

  test("the Scroll cue is a 44px link to #numbers that brings the stats band into view", async ({
    page,
  }) => {
    const cue = page.locator('a[href="#numbers"]');
    await expect(cue).toHaveCount(1);
    await expect(cue).toBeVisible();
    await expect(cue).toContainText("Scroll");
    const box = await cue.boundingBox();
    expect(box, "cue box").not.toBeNull();
    expect(box!.width, "cue width").toBeGreaterThanOrEqual(44);
    expect(box!.height, "cue height").toBeGreaterThanOrEqual(44);
    await expect(page.locator("#numbers")).toHaveCount(1);
    await expect(page.locator("#numbers")).not.toBeInViewport();
    await cue.click();
    await expect(page.locator("#numbers")).toBeInViewport();
  });

  test("the hero scrim is aria-hidden and sits outside the zoom layer", async ({
    page,
  }) => {
    const scrim = page.locator("[data-hero-scrim]");
    await expect(scrim).toHaveCount(1);
    await expect(scrim).toHaveAttribute("aria-hidden", "true");
    await expect(
      page.locator("[data-hero-media] [data-hero-scrim]"),
    ).toHaveCount(0);
    await expect(page.locator("[data-hero-media]")).toHaveCount(1);
  });

  test('the header "RFP" link is filled with the accent', async ({ page }) => {
    const rfp = page
      .getByRole("banner")
      .getByRole("link", { name: "RFP", exact: true });
    await expect(rfp).toBeVisible();
    await expect(rfp).toHaveCSS("background-color", ACCENT_RGB);
  });

  test("the CTA band is filled with the accent and uses no muted text", async ({
    page,
  }) => {
    // The CTA band is the last section in main that holds an RFP link.
    const band = page
      .getByRole("main")
      .locator('a[href="/halvorsen/rfp"]')
      .last()
      .locator("xpath=ancestor::section[1]");
    await expect(band).toHaveCount(1);
    await expect(band).toHaveCSS("background-color", ACCENT_RGB);
    await expect(band.locator(".text-muted")).toHaveCount(0);
    const muted = await band.evaluate(
      (el, mutedRgb) =>
        [el, ...Array.from(el.querySelectorAll("*"))].filter(
          (n) => getComputedStyle(n).color === mutedRgb,
        ).length,
      MUTED_RGB,
    );
    expect(muted, "elements rendered in the muted color").toBe(0);
  });

  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    await expect(
      page
        .getByRole("region", { name: "Demo banner" })
        .getByRole("button", { name: "Reset demo" }),
    ).toBeEnabled();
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
