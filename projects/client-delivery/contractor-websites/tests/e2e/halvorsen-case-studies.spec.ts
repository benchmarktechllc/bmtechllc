import { test, expect } from "./fixtures";
import { loadCaseStudies } from "./helpers/halvorsen-data";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import { expectDemoBanner } from "./helpers/labels";

test.describe("halvorsen case studies", () => {
  test("there are exactly two case studies", () => {
    expect(loadCaseStudies().map((c) => c.slug)).toEqual([
      "kestrel-point-medical-pavilion",
      "meridian-hall-office-retrofit",
    ]);
  });

  for (const slug of [
    "kestrel-point-medical-pavilion",
    "meridian-hall-office-retrofit",
  ]) {
    test.describe(slug, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/halvorsen/case-studies/${slug}`);
        await expectDemoBanner(page);
      });

      test("renders the title as the h1 and in the document title", async ({
        page,
      }) => {
        const study = loadCaseStudies().find((c) => c.slug === slug)!;
        await expect(
          page.getByRole("heading", { level: 1, name: study.title }),
        ).toBeVisible();
        await expect(page).toHaveTitle(new RegExp(study.title));
      });

      test("shows the challenge and approach paragraphs", async ({ page }) => {
        const study = loadCaseStudies().find((c) => c.slug === slug)!;
        for (const para of [...study.challenge, ...study.approach]) {
          await expect(
            page.getByRole("main").getByText(para, { exact: true }).first(),
            para.slice(0, 40),
          ).toBeVisible();
        }
      });

      test("lists four outcome metrics", async ({ page }) => {
        const study = loadCaseStudies().find((c) => c.slug === slug)!;
        const metrics = page.getByLabel("Outcome metrics");
        await expect(metrics.locator("dt")).toHaveCount(4);
        await expect(metrics.locator("dd")).toHaveCount(4);
        for (const m of study.metrics) {
          await expect(metrics).toContainText(m.value);
          await expect(metrics).toContainText(m.label);
        }
      });

      test("has no gallery heading, list or gallery images", async ({
        page,
      }) => {
        await expect(
          page.getByRole("heading", { name: /gallery/i }),
        ).toHaveCount(0);
        await expect(page.getByRole("list", { name: /gallery/i })).toHaveCount(
          0,
        );
        await expect(page.locator('img[src*="gallery"]')).toHaveCount(0);
        await expect(page.locator('img[srcset*="gallery"]')).toHaveCount(0);
      });

      test("offers a call to action to the RFP form", async ({ page }) => {
        await expect(
          page.getByRole("main").locator('a[href="/halvorsen/rfp"]').first(),
        ).toBeVisible();
      });

      test("has no serious or critical a11y violations", async ({ page }) => {
        await expectNoSeriousA11yViolations(page);
      });
    });
  }

  // notFound() answers with a real 404 under `next start`; the browser then logs
  // "Failed to load resource" for that one document URL. Allow only that message.
  test.describe("unknown slug", () => {
    test.use({
      allowedConsoleErrors: [
        /^console\.error: Failed to load resource.*404.* @ .*\/halvorsen\/case-studies\/nope$/,
      ],
    });
    test.beforeEach(async ({ page }) => {
      const response = await page.goto("/halvorsen/case-studies/nope");
      expect(response?.status()).toBe(404);
    });

    test("shows the themed not-found page with the banner", async ({
      page,
    }) => {
      await expect(
        page.getByRole("heading", { name: "Case study not found" }),
      ).toBeVisible();
      await expectDemoBanner(page);
    });

    test("links back to the projects page", async ({ page }) => {
      await page
        .getByRole("main")
        .getByRole("link", { name: /projects/i })
        .first()
        .click();
      await expect(page).toHaveURL(/\/halvorsen\/projects$/);
    });

    test("is marked noindex", async ({ page }) => {
      // Next emits its own noindex for not-found plus the page's: two identical tags are fine.
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
        "content",
        /noindex/,
      );
    });

    test("is themed as Halvorsen", async ({ page }) => {
      await expect(page.locator("[data-theme]").first()).toHaveAttribute(
        "data-theme",
        "halvorsen",
      );
    });

    test("has no serious or critical a11y violations", async ({ page }) => {
      await expect(
        page.getByRole("heading", { name: "Case study not found" }),
      ).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });
  });
});
