import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  BP_ROI_KEY,
  KEY,
  OTHER_KEY,
  TITLES,
  announcement,
  clearBtn,
  expectNoSeriousAxe,
  heading,
  noHorizontalOverflow,
  openAt,
  seed,
  sizes,
  step,
} from "./control-room-deploy-helpers";

/* Slice 14 part 1: /control-room/deploy/ page basics and ROI step. Contract: see control-room-deploy-helpers.ts. */

const label = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const val = (page: Page, key: string) => page.getByTestId(`roi-${key}`);
const open = (page: Page) => openAt(page, "roi");

for (const [name, size] of sizes) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test("page basics: one h1 'Deployment request', Impact h2, results, no overflow, axe", async ({
      page,
    }) => {
      await open(page);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await expect(page.locator("h1:visible")).toHaveText("Deployment request");
      await expect(heading(page, TITLES.roi)).toBeVisible();
      await expect(page.locator("[data-concept='control-room']")).toHaveCount(1);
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

    test("values survive reload and are stored under the control-room key", async ({ page }) => {
      await open(page);
      await label(page, "People").fill("10");
      await label(page, "Monthly run cost").fill("500");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      await expect
        .poll(() => page.evaluate((k) => localStorage.getItem(k), KEY("roi")))
        .toContain("10");
      expect(await page.evaluate((k) => localStorage.getItem(k), BP_ROI_KEY)).toBeNull();
      await page.reload();
      await expect(step(page, "roi")).toBeVisible();
      await expect(label(page, "People")).toHaveValue("10");
      await expect(label(page, "Monthly run cost")).toHaveValue("500");
      await expect(val(page, "annualRunCost")).toContainText("$6,000");
    });

    test("keyboard only: Tab through the fields in order, then Enter on Clear my data", async ({
      page,
    }) => {
      await open(page);
      await label(page, "People").focus();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("10");
      await expect(val(page, "annualHoursSaved")).toContainText("1,248");
      for (const n of [
        "Hours per week",
        "Hourly cost",
        "Automation share (%)",
        "Implementation cost",
        "Monthly run cost",
      ]) {
        await page.keyboard.press("Tab");
        await expect(label(page, n)).toBeFocused();
      }
      let found = false;
      for (let i = 0; i < 12 && !found; i++) {
        await page.keyboard.press("Tab");
        found = await clearBtn(page).evaluate((el) => el === document.activeElement);
      }
      expect(found, "Clear my data reachable by Tab").toBe(true);
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("live-region")).toContainText("Your data has been cleared.");
      await expect(label(page, "People")).toHaveValue("5");
    });
  });
}

test.describe("clear my data", () => {
  test("removes control-room and blueprint keys only, resets to defaults and announces", async ({
    page,
  }) => {
    await seed(page, { [BP_ROI_KEY]: { people: 9 } }, { [OTHER_KEY]: "keep-me" });
    await open(page);
    await label(page, "People").fill("7");
    await expect(val(page, "annualHoursSaved")).toContainText("874");
    const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
    await expect.poll(keys).toEqual(expect.arrayContaining([KEY("roi"), BP_ROI_KEY, OTHER_KEY]));

    const live = page.getByTestId("live-region");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await expect(live).toHaveAttribute("role", "status");
    await clearBtn(page).click();
    await expect(live).toContainText("Your data has been cleared.");
    await expect(step(page, "roi")).toBeVisible();
    await expect(label(page, "People")).toHaveValue("5");
    await expect(val(page, "annualHoursSaved")).toContainText("624");
    expect(await keys()).toEqual([OTHER_KEY]);
    expect(await page.evaluate((k) => localStorage.getItem(k), OTHER_KEY)).toBe("keep-me");

    await page.reload();
    await expect(label(page, "People")).toHaveValue("5");
    expect(await keys()).toEqual([OTHER_KEY]);
  });
});

test.describe("focus", () => {
  test("first load does not move focus; ROI heading is not announced as a step change", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("h1:visible")).not.toBeFocused();
    await expect(heading(page, TITLES.roi)).not.toBeFocused();
    await expect(page.getByTestId("live-region")).not.toContainText(announcement("roi"));
  });
});

test.describe("navigation to Deploy (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Deploy nav item is available, marked current and links to the page", async ({
    page,
  }, testInfo) => {
    const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
    await page.goto("control-room/");
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Deploy" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/deploy/?$`));
    await expect(step(page, "roi")).toBeVisible();
    await expect(page.locator('a[aria-current="page"][href*="/control-room/deploy"]')).toHaveCount(
      1,
    );
  });

  test('palette "Go to Deploy" reaches the page', async ({ page }, testInfo) => {
    const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
    await page.goto("control-room/");
    await page
      .getByRole("button")
      .filter({ hasText: /^\s*(Ctrl K|⌘K)\s*$/ })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("combobox").fill("Go to Deploy");
    await dialog.getByRole("option", { name: /Go to Deploy/ }).click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/deploy/?$`));
    await expect(step(page, "roi")).toBeVisible();
  });
});
