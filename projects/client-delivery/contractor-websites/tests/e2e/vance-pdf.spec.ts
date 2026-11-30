import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { loadProjects } from "./helpers/vance-data";

test.describe("vance portfolio PDF", () => {
  test("/vance/portfolio.pdf is served as a PDF", async ({ request }) => {
    const res = await request.get("/vance/portfolio.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    const body = await res.body();
    expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(body.length).toBeGreaterThan(10 * 1024);
  });

  test("the download link saves teodor-vance-portfolio.pdf", async ({
    page,
  }) => {
    await page.goto("/vance");
    const link = page.getByRole("link", { name: "Download portfolio (PDF)" });
    await expect(link).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      link.click(),
    ]);
    expect(download.suggestedFilename()).toBe("teodor-vance-portfolio.pdf");
  });
});

test.describe("vance print route", () => {
  test("returns 200 with the banner, brand and every project", async ({
    page,
  }) => {
    const response = await page.goto("/vance/portfolio/print");
    expect(response?.status()).toBe(200);
    await expectDemoBanner(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Teodor Vance, Builder" }),
    ).toBeVisible();
    for (const p of loadProjects()) {
      await expect(
        page.getByRole("heading", { name: p.title, exact: true }),
        p.title,
      ).toBeVisible();
    }
  });

  test("renders on a white ground under print media", async ({ page }) => {
    await page.goto("/vance/portfolio/print");
    await expectDemoBanner(page);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator('[data-theme="vance"]').first()).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
  });

  test("has no interactive filter controls", async ({ page }) => {
    await page.goto("/vance/portfolio/print");
    await expectDemoBanner(page);
    await expect(page.getByLabel("Category", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Year", { exact: true })).toHaveCount(0);
  });
});
