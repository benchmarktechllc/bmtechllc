import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { STORE_VERSION } from "../src/core/store";

/*
 * SELECTOR CONTRACT for /blueprint/assess/ (Slice 10 part 1, ROI step).
 *
 * Route: <base>/blueprint/assess/ with exactly one visible h1. Step lives in the store, not the URL.
 * Only the current step renders; its container is data-testid="step-roi" for the ROI step.
 * Numbers use thousands separators and the "$" currency (no U+2212; negatives use "-").
 *
 * Inputs (getByLabel, exact; text inputs, parsed with parseRoiField): "People", "Hours per week",
 *   "Hourly cost", "Automation share (%)", "Implementation cost", "Monthly run cost".
 * Invalid field: aria-invalid="true" and aria-describedby naming an element whose text is the core
 *   error message (e.g. "Enter a number.", "Enter 0 or more."); that element is data-testid="error-<field>"
 *   (field = people|hoursPerWeek|hourlyCost|automationShare|implementationCost|monthlyRunCost).
 *   While any field is invalid, data-testid="roi-results" is not rendered. Valid fields have no aria-invalid="true".
 * Results (data-testid="roi-results", visible when valid): "roi-formula" (all six formulas in words/symbols),
 *   and one element per value: roi-annualHoursSaved ("624"), roi-annualSavings ("$28,080"),
 *   roi-annualRunCost ("$3,600"), roi-netAnnualBenefit ("$24,480"), roi-paybackMonths ("7.4", "No payback"
 *   when null), roi-firstYearRoi ("63%"). Each testid element's text CONTAINS the formatted value.
 * Clamp: automationShare > 100 is stored as 100; the field shows 100 after blur and
 *   data-testid="roi-clamped-note" is visible (text mentions "automation share" and "100").
 *   The note is absent when nothing is clamped.
 * Global: button "Clear my data" (always visible; calls clearAll, returns to ROI with defaults);
 *   <div data-testid="live-region" role="status" aria-live="polite"> always in the DOM, text
 *   "Your data has been cleared." after clearing.
 * Storage notice (not tested here): role="status"-style notice with button "Dismiss".
 * Store keys: concept "blueprint", prefix "" -> bmtech:blueprint:roi (via createFlowStores("blueprint")).
 * Tab order: People, Hours per week, Hourly cost, Automation share (%), Implementation cost,
 *   Monthly run cost (DOM order), before any "Clear my data" button reachable by Tab.
 */

const ASSESS = "blueprint/assess/";
const ROI_KEY = "bmtech:blueprint:roi";
const CR_ROI_KEY = "bmtech:control-room:roi";
const OTHER_KEY = "unrelated:key";

const label = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const step = (page: Page) => page.getByTestId("step-roi");
const val = (page: Page, key: string) => page.getByTestId(`roi-${key}`);

async function open(page: Page) {
  await page.goto(ASSESS);
  await expect(step(page)).toBeVisible();
}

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

const seed = (page: Page, entries: Record<string, unknown>, raw: Record<string, string> = {}) =>
  page.addInitScript(
    ([e, r, v]) => {
      // Seed once, so a reload keeps whatever the page has written since.
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [k, d] of Object.entries(e as Record<string, unknown>)) {
        localStorage.setItem(k, JSON.stringify({ v, data: d }));
      }
      for (const [k, d] of Object.entries(r as Record<string, string>)) localStorage.setItem(k, d);
    },
    [entries, raw, STORE_VERSION] as const,
  );

const sizes = [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const;

for (const [name, size] of sizes) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test("page basics: one h1, default results, no overflow, no serious axe violations", async ({
      page,
    }) => {
      await open(page);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await expect(page.getByTestId("roi-results")).toBeVisible();
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });

    test("defaults give the SPEC fixture values and show the formulas", async ({ page }) => {
      await open(page);
      await expect(label(page, "People")).toHaveValue("5");
      await expect(label(page, "Hours per week")).toHaveValue("6");
      await expect(label(page, "Hourly cost")).toHaveValue("45");
      await expect(label(page, "Automation share (%)")).toHaveValue("40");
      await expect(label(page, "Implementation cost")).toHaveValue("15000");
      await expect(label(page, "Monthly run cost")).toHaveValue("300");

      await expect(val(page, "annualHoursSaved")).toContainText("624");
      await expect(val(page, "annualSavings")).toContainText("$28,080");
      await expect(val(page, "annualRunCost")).toContainText("$3,600");
      await expect(val(page, "netAnnualBenefit")).toContainText("$24,480");
      await expect(val(page, "paybackMonths")).toContainText("7.4");
      await expect(val(page, "firstYearRoi")).toContainText("63%");
      await expect(page.getByTestId("roi-formula")).toContainText("52");
      await expect(page.getByTestId("roi-clamped-note")).toHaveCount(0);
    });

    test("changing people to 10 updates the results", async ({ page }) => {
      await open(page);
      await label(page, "People").fill("10");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      await expect(val(page, "annualSavings")).toContainText("$56,160");
    });

    for (const [bad, message] of [
      ["abc", "Enter a number."],
      ["-1", "Enter 0 or more."],
    ] as const) {
      test(`"${bad}" in People shows an inline error tied to the field`, async ({ page }) => {
        await open(page);
        const people = label(page, "People");
        await people.fill(bad);
        await expect(people).toHaveAttribute("aria-invalid", "true");
        const err = page.getByTestId("error-people");
        await expect(err).toBeVisible();
        await expect(err).toContainText(message);
        const id = await people.getAttribute("aria-describedby");
        expect(id).toBeTruthy();
        expect(id!.split(/\s+/)).toContain((await err.getAttribute("id")) ?? "missing-id");
        await expect(page.getByTestId("roi-results")).toHaveCount(0);
        await expect(label(page, "Hours per week")).not.toHaveAttribute("aria-invalid", "true");

        await people.fill("5");
        await expect(people).not.toHaveAttribute("aria-invalid", "true");
        await expect(page.getByTestId("error-people")).toHaveCount(0);
        await expect(page.getByTestId("roi-results")).toBeVisible();
        await expectNoSeriousAxe(page);
      });
    }

    test("automation share above 100 is clamped with a note", async ({ page }) => {
      await open(page);
      const share = label(page, "Automation share (%)");
      await share.fill("150");
      await share.blur();
      const note = page.getByTestId("roi-clamped-note");
      await expect(note).toBeVisible();
      await expect(note).toContainText(/automation share/i);
      await expect(note).toContainText("100");
      await expect(share).not.toHaveAttribute("aria-invalid", "true");
      // 5 x 6 x 52 x 100% = 1,560 hours
      await expect(val(page, "annualHoursSaved")).toContainText("1,560");
      await share.fill("40");
      await expect(page.getByTestId("roi-clamped-note")).toHaveCount(0);
    });

    test("negative automation share is rejected, not clamped", async ({ page }) => {
      await open(page);
      const share = label(page, "Automation share (%)");
      await share.fill("-5");
      await expect(share).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByTestId("error-automationShare")).toBeVisible();
      await expect(page.getByTestId("roi-results")).toHaveCount(0);
    });

    test("values survive reload", async ({ page }) => {
      await open(page);
      await label(page, "People").fill("10");
      await label(page, "Monthly run cost").fill("500");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      await page.reload();
      await expect(step(page)).toBeVisible();
      await expect(label(page, "People")).toHaveValue("10");
      await expect(label(page, "Monthly run cost")).toHaveValue("500");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      await expect(val(page, "annualRunCost")).toContainText("$6,000");
    });

    test("keyboard only: Tab through the fields in order, type values, Enter on Clear my data", async ({
      page,
    }) => {
      await open(page);
      await label(page, "People").focus();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("10");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      for (const name of [
        "Hours per week",
        "Hourly cost",
        "Automation share (%)",
        "Implementation cost",
        "Monthly run cost",
      ]) {
        await page.keyboard.press("Tab");
        await expect(label(page, name)).toBeFocused();
      }
      let found = false;
      for (let i = 0; i < 12 && !found; i++) {
        await page.keyboard.press("Tab");
        found = await page
          .getByRole("button", { name: "Clear my data" })
          .evaluate((el) => el === document.activeElement);
      }
      expect(found, "Clear my data reachable by Tab").toBe(true);
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("live-region")).toContainText("Your data has been cleared.");
      await expect(label(page, "People")).toHaveValue("5");
    });
  });
}

test.describe("clear my data", () => {
  test("removes blueprint and control-room keys only, resets to defaults and announces", async ({
    page,
  }) => {
    await seed(page, { [CR_ROI_KEY]: { people: 9 } }, { [OTHER_KEY]: "keep-me" });
    await open(page);
    await label(page, "People").fill("7");
    await expect(val(page, "annualHoursSaved")).toContainText("874");
    const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
    expect(await keys()).toEqual(expect.arrayContaining([ROI_KEY, CR_ROI_KEY, OTHER_KEY]));

    const live = page.getByTestId("live-region");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await page.getByRole("button", { name: "Clear my data" }).click();
    await expect(live).toContainText("Your data has been cleared.");
    await expect(step(page)).toBeVisible();
    await expect(label(page, "People")).toHaveValue("5");
    await expect(val(page, "annualHoursSaved")).toContainText("624");
    expect(await keys()).toEqual([OTHER_KEY]);
    expect(await page.evaluate((k) => localStorage.getItem(k), OTHER_KEY)).toBe("keep-me");

    await page.reload();
    await expect(label(page, "People")).toHaveValue("5");
    expect(await keys()).toEqual([OTHER_KEY]);
  });

  test("focus is not moved on first load", async ({ page }) => {
    await open(page);
    await expect(page.locator("h1:visible")).not.toBeFocused();
  });
});

test("Assess is available in the rail and links to the page", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("blueprint/");
  const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
  await page
    .getByRole("navigation", { name: "Contents" })
    .getByRole("link", { name: "Assess" })
    .click();
  await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/assess/?$`));
  await expect(step(page)).toBeVisible();
});
