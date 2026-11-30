import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { loadProfile, loadTestimonials } from "./helpers/vance-data";

test.describe("vance home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/vance");
    await expectDemoBanner(page);
  });

  for (const name of [
    "About",
    "Career",
    "Certifications",
    "Testimonials",
    "References",
  ]) {
    test(`shows the "${name}" heading`, async ({ page }) => {
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
    });
  }

  test("shows every bio paragraph", async ({ page }) => {
    for (const para of loadProfile().bio) {
      await expect(
        page.getByRole("main").getByText(para, { exact: true }).first(),
        para.slice(0, 40),
      ).toBeVisible();
    }
  });

  test("shows every testimonial quote and author", async ({ page }) => {
    const items = loadTestimonials();
    expect(items.length).toBeGreaterThanOrEqual(3);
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

  test("shows every career timeline entry", async ({ page }) => {
    for (const entry of loadProfile().timeline) {
      await expect(
        page.getByText(entry.title, { exact: true }).first(),
        entry.title,
      ).toBeVisible();
    }
  });

  test("shows every certification", async ({ page }) => {
    for (const cert of loadProfile().certifications) {
      await expect(
        page.getByText(cert.name, { exact: true }).first(),
        cert.name,
      ).toBeVisible();
    }
  });

  test("lists three references, each with contact details on request", async ({
    page,
  }) => {
    const refs = page.getByRole("region", { name: "References" });
    const items = refs.getByRole("listitem");
    await expect(items).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(items.nth(i)).toContainText("Contact details on request");
    }
  });

  test("the booking call to action goes to /vance/book", async ({ page }) => {
    await page
      .getByRole("main")
      .getByRole("link", { name: /book/i })
      .last()
      .click();
    await expect(page).toHaveURL(/\/vance\/book$/);
  });

  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    // Wait for hydration: Reset demo is disabled until then.
    await expect(
      page
        .getByRole("region", { name: "Demo banner" })
        .getByRole("button", { name: "Reset demo" }),
    ).toBeEnabled();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("the footer carries the fictional-content notice", async ({ page }) => {
    await expect(page.getByRole("contentinfo")).toContainText(
      "All companies, people, projects, reviews and numbers in these demos are fictional.",
    );
  });
});
