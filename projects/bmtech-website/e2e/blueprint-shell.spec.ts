import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const HOME = "blueprint/";
const DEPARTMENTS = ["Sales", "Customer Support", "Finance", "Operations", "HR", "IT"];

async function expectNoSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

async function noHorizontalOverflow(page: Page) {
  const o = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(o.sw).toBeLessThanOrEqual(o.iw);
}

test.describe("mobile 360x740", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("no horizontal overflow, one h1, trigger visible, rail hidden", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await noHorizontalOverflow(page);
    await expect(page.getByRole("button", { name: "Contents" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Contents" })).toBeHidden();
  });

  test("drawer opens, traps focus, closes on Esc and returns focus", async ({ page }) => {
    await page.goto(HOME);
    const trigger = page.getByRole("button", { name: "Contents" });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link")).toHaveCount(6);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("clicking a drawer link navigates and closes the drawer", async ({ page }, testInfo) => {
    await page.goto("blueprint/nope/");
    await page.getByRole("button", { name: "Contents" }).click();
    const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
    const dialog = page.getByRole("dialog");
    const link = dialog.getByRole("link", { name: /overview/i });
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("href", new RegExp(`^${prefix}/blueprint/?$`));
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/?$`));
    await expect(page.getByRole("tablist")).toBeVisible();
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(dialog).toBeHidden();
  });

  test("axe: home and open drawer", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expectNoSeriousAxe(page);
    await page.getByRole("button", { name: "Contents" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    // The panel fades in; axe must not sample blended colors mid-transition (flaked once on slower CI).
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await expectNoSeriousAxe(page);
  });
});

test.describe("desktop 1280x800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("rail visible with 6 links, trigger hidden, rail sticky", async ({ page }) => {
    await page.goto(HOME);
    const rail = page.getByRole("navigation", { name: "Contents" });
    await expect(rail).toBeVisible();
    await expect(rail.getByRole("link")).toHaveCount(6);
    await expect(page.getByRole("button", { name: "Contents" })).toBeHidden();
    await noHorizontalOverflow(page);
    expect(
      await rail.evaluate(
        (el) =>
          getComputedStyle(el).position === "sticky" ||
          getComputedStyle(el.parentElement!).position === "sticky",
      ),
    ).toBe(true);
  });

  test("axe: home", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expectNoSeriousAxe(page);
  });
});

test.describe("systems map (keyboard only)", () => {
  test("tabs pattern: roving tabindex, Arrow/Home/End, panel lists agents", async ({ page }) => {
    await page.goto(HOME);
    const list = page.getByRole("tablist");
    await expect(list).toBeVisible();
    const tabs = list.getByRole("tab");
    await expect(tabs).toHaveCount(6);
    for (let i = 0; i < 6; i++) await expect(tabs.nth(i)).toContainText(DEPARTMENTS[i]!);

    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.nth(0)).toHaveAttribute("tabindex", "0");
    await expect(tabs.nth(1)).toHaveAttribute("tabindex", "-1");

    await tabs.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "false");
    await page.keyboard.press("End");
    await expect(tabs.nth(5)).toBeFocused();
    await expect(tabs.nth(5)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(5)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(tabs.nth(0)).toBeFocused();
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");

    // Tab from the selected tab moves into the panel region, not to the next tab.
    await page.keyboard.press("Tab");
    await expect(tabs.nth(1)).not.toBeFocused();
  });

  test("selecting a department reveals its agents in the tabpanel", async ({ page }) => {
    await page.goto(HOME);
    const tabs = page.getByRole("tablist").getByRole("tab");
    const panel = page.getByRole("tabpanel");
    await expect(panel).toContainText("Lead Qualifier");
    await expect(panel).not.toContainText("Ticket Triager");
    await tabs.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(panel).toContainText("Ticket Triager");
    await expect(panel).not.toContainText("Lead Qualifier");
    const labelled = await tabs.nth(1).getAttribute("aria-controls");
    expect(labelled).toBeTruthy();
    await expect(panel).toHaveAttribute("id", labelled!);
  });

  test("map shows a Simulated badge", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("[data-simulated]").first()).toBeVisible();
    await expect(page.getByText(/illustrative/i).first()).toBeVisible();
  });
});

test.describe("404 pages", () => {
  test("/blueprint/nope/ returns 404 with Blueprint heading and base-path-correct home link", async ({
    page,
  }, testInfo) => {
    const res = await page.goto("blueprint/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
    const home = page.locator(
      `main a[href="${prefix}/blueprint/"], main a[href="${prefix}/blueprint"]`,
    );
    await expect(home.first()).toBeVisible();
    await home.first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/?$`));
    await expect(page.getByRole("tablist")).toBeVisible();
  });

  test("/nope/ still shows the root 404, not Blueprint's", async ({ page }) => {
    const res = await page.goto("nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Contents" })).toHaveCount(0);
    await expect(page.locator('a[href$="/blueprint/catalog/"]')).toHaveCount(0);
  });

  test("page-not-found source route is noindex", async ({ page }) => {
    await page.goto("blueprint/page-not-found/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("axe: Blueprint 404", async ({ page }) => {
    await page.goto("blueprint/nope/");
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expectNoSeriousAxe(page);
  });
});

const durations = (el: Element) =>
  getComputedStyle(el)
    .transitionDuration.split(",")
    .map((d) => parseFloat(d));

test.describe("reduced motion", () => {
  test.use({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });

  test("drawer and map panel have zero transition duration", async ({ page }) => {
    await page.goto(HOME);
    expect((await page.getByRole("tabpanel").evaluate(durations)).every((d) => d === 0)).toBe(true);
    await page.getByRole("button", { name: "Contents" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect((await dialog.evaluate(durations)).every((d) => d === 0)).toBe(true);
  });
});

test.describe("no-preference motion (control)", () => {
  test.use({ viewport: { width: 360, height: 740 }, reducedMotion: "no-preference" });

  test("drawer and map panel have non-zero transition duration", async ({ page }) => {
    await page.goto(HOME);
    expect((await page.getByRole("tabpanel").evaluate(durations)).some((d) => d > 0)).toBe(true);
    await page.getByRole("button", { name: "Contents" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect((await dialog.evaluate(durations)).some((d) => d > 0)).toBe(true);
  });
});
