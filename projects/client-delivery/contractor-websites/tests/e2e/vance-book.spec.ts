import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  expectDemoBanner,
  expectSimulatedBadge,
  expectSimulatedNotice,
} from "./helpers/labels";

const KEY = "demo:vance:bookings";
const THU_10 = "Thu, Dec 10 at 10:00";
const THU_11 = "Thu, Dec 10 at 11:00";

// Noon UTC keeps the browser-local date at Dec 7 or 8 in every timezone used here.
const NOW = new Date("2026-12-07T12:00:00Z");

const calendar = (page: Page) =>
  page.getByRole("region", { name: "Book a consultation" });
const slot = (page: Page, name: string) =>
  calendar(page).getByRole("button", { name, exact: true });
const resetButton = (page: Page) =>
  page
    .getByRole("region", { name: "Demo banner" })
    .getByRole("button", { name: "Reset demo" });

test.describe("vance booking", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
  });

  test("shows the banner and a Simulated badge on the calendar", async ({
    page,
  }) => {
    await page.goto("/vance/book");
    await expectDemoBanner(page);
    await expectSimulatedBadge(calendar(page));
  });

  test("offers open slots and omits blacked-out days", async ({ page }) => {
    await page.goto("/vance/book");
    await expect(slot(page, THU_10)).toBeVisible();
    await expect(
      calendar(page).getByRole("button", { name: /^Thu, Dec 17 at/ }),
    ).toHaveCount(0);
  });

  test("keeps an empty live region mounted before booking", async ({
    page,
  }) => {
    await page.goto("/vance/book");
    await expect(slot(page, THU_10)).toBeVisible();
    const region = calendar(page).getByRole("status");
    await expect(region).toHaveCount(1);
    await expect(region).toHaveText("");
  });

  test("Confirm booking is disabled until a slot is selected", async ({
    page,
  }) => {
    await page.goto("/vance/book");
    const confirm = calendar(page).getByRole("button", {
      name: "Confirm booking",
    });
    await expect(confirm).toBeDisabled();
    await slot(page, THU_10).click();
    await expect(confirm).toBeEnabled();
  });

  test("books a slot, persists it, hides it after reload and restores it on reset", async ({
    page,
  }) => {
    await page.goto("/vance/book");
    await expect(resetButton(page)).toBeEnabled();
    await slot(page, THU_10).click();
    await expect(slot(page, THU_10)).toHaveAttribute("aria-pressed", "true");
    await calendar(page)
      .getByRole("button", { name: "Confirm booking" })
      .click();

    await expectSimulatedNotice(page);
    await expect(calendar(page).getByRole("status")).toContainText(THU_10);
    await expect(slot(page, THU_10)).toHaveCount(0);
    const stored = await page.evaluate((k) => localStorage.getItem(k), KEY);
    expect(JSON.parse(stored ?? "null")).toEqual(["2026-12-10T10:00"]);

    await page.reload();
    await expect(slot(page, THU_11)).toBeVisible();
    await expect(slot(page, THU_10)).toHaveCount(0);

    await expect(resetButton(page)).toBeEnabled();
    await Promise.all([page.waitForEvent("load"), resetButton(page).click()]);
    await expect(slot(page, THU_10)).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("corrupt stored bookings are ignored and all slots render", async ({
    page,
  }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "not json"), KEY);
    await page.goto("/vance/book");
    await expect(slot(page, THU_10)).toBeVisible();
    await expect(slot(page, THU_11)).toBeVisible();
  });
});

test.describe("vance booking: API failure", () => {
  test.use({ allowedConsoleErrors: [/Failed to load resource.*500/] });

  test("shows an error with Retry, then recovers", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.route("**/api/sim/availability*", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ simulated: true, error: "boom" }),
      }),
    );
    await page.goto("/vance/book");
    await expect(
      calendar(page).getByText("Couldn't load available times"),
    ).toBeVisible();
    const retry = calendar(page).getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();

    await page.unroute("**/api/sim/availability*");
    await retry.click();
    await expect(slot(page, THU_10)).toBeVisible();
  });
});

test.describe("vance booking: other timezone", () => {
  test.use({ timezoneId: "Pacific/Auckland" });

  test("still shows the consultant's wall-clock slot", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.goto("/vance/book");
    await expect(slot(page, THU_10)).toBeVisible();
  });
});
