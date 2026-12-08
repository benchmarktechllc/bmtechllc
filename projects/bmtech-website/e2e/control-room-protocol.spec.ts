import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { methodSteps } from "../src/content";
import { test, expect } from "./fixtures";

const PROTOCOL = "control-room/protocol/";
const NAMES = ["Discover", "Assess", "Design", "Pilot", "Scale"];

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
const list = (page: Page) => page.getByRole("tablist", { name: "Protocol pipeline" });
const tabs = (page: Page) => list(page).getByRole("tab");
const panel = (page: Page) => page.getByRole("tabpanel");

test.describe("protocol pipeline", () => {
  test("5 tabs, first selected, roving tabindex, focusable panel", async ({ page }) => {
    await page.goto(PROTOCOL);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(tabs(page)).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(tabs(page).nth(i)).toContainText(NAMES[i]!);
    await expect(tabs(page).nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(tabs(page).nth(0)).toHaveAttribute("tabindex", "0");
    for (let i = 1; i < 5; i++) {
      await expect(tabs(page).nth(i)).toHaveAttribute("aria-selected", "false");
      await expect(tabs(page).nth(i)).toHaveAttribute("tabindex", "-1");
    }
    await expect(panel(page)).toHaveCount(1);
    await expect(panel(page)).toHaveAttribute("tabindex", "0");
    await expect(panel(page)).toContainText(methodSteps[0]!.summary);
  });

  test("keyboard: arrows activate and wrap, Home/End, Tab moves to the panel", async ({ page }) => {
    await page.goto(PROTOCOL);
    await tabs(page).nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs(page).nth(1)).toBeFocused();
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(panel(page)).toContainText(methodSteps[1]!.summary);
    await page.keyboard.press("End");
    await expect(tabs(page).nth(4)).toBeFocused();
    await expect(tabs(page).nth(4)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(tabs(page).nth(0)).toBeFocused();
    await expect(tabs(page).nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tabs(page).nth(4)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(tabs(page).nth(0)).toBeFocused();
    await expect(tabs(page).nth(4)).toHaveAttribute("tabindex", "-1");
    await page.keyboard.press("Tab");
    await expect(panel(page)).toBeFocused();
  });

  test("click selects a stage", async ({ page }) => {
    await page.goto(PROTOCOL);
    await tabs(page).nth(3).click();
    await expect(tabs(page).nth(3)).toHaveAttribute("aria-selected", "true");
    await expect(panel(page)).toContainText(methodSteps[3]!.summary);
  });

  test("prerendered HTML names all 5 stages without JS", async ({ request }) => {
    const html = await (await request.get(PROTOCOL)).text();
    for (const n of NAMES) expect(html).toContain(n);
    expect(html).toContain("Protocol pipeline");
  });

  test("nav marks Protocol current", async ({ page }) => {
    await page.goto(PROTOCOL);
    await expect(page.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(
      page.locator('a[aria-current="page"][href*="/control-room/protocol"]'),
    ).toHaveCount(1);
  });
});

for (const [label, size] of [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport: size });
    test("one h1, no overflow, axe clean", async ({ page }) => {
      await page.goto(PROTOCOL);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
    test("axe clean on a later stage", async ({ page }) => {
      await page.goto(PROTOCOL);
      await tabs(page).nth(4).click();
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
  });
}
