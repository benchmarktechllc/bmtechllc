import { test, expect } from "./fixtures";
import {
  KESTREL,
  loadHome,
  loadProjects,
  loadTestimonials,
} from "./helpers/halvorsen-data";
import { expectDemoBanner } from "./helpers/labels";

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
