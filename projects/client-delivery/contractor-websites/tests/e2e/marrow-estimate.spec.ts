import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectDemoBanner, expectSimulatedBadge } from "./helpers/labels";
import {
  estimator,
  handoffLink,
  optionBox,
  resetButton,
  resultRegion,
  roomSelect,
  sqftInput,
  tierRadio,
  trackEstimateRequests,
} from "./helpers/marrow";
import {
  DEFAULT_RANGE,
  HANDOFF_HREF,
  HEATED_RANGE,
  KITCHEN_BESPOKE_RANGE,
  KITCHEN_PREMIUM_RANGE,
  PRIMARY_PREMIUM_BASE,
  PRIMARY_PREMIUM_RANGE,
  SQFT_MESSAGE,
} from "./helpers/marrow-data";

async function open(page: Page): Promise<void> {
  await page.goto("/marrow/estimate");
  await expectDemoBanner(page);
  await expect(resetButton(page)).toBeEnabled();
  await expect(resultRegion(page)).toContainText(DEFAULT_RANGE);
}

/** Primary bath, 120 sq ft, Premium finish. */
async function setPrimaryBathPremium(page: Page): Promise<void> {
  await roomSelect(page).selectOption({ label: "Primary bath" });
  await sqftInput(page).fill("120");
  await tierRadio(page, "Premium").check();
  await expect(resultRegion(page)).toContainText(PRIMARY_PREMIUM_RANGE);
}

test.describe("marrow estimator", () => {
  test("shows the controls and a default estimate for a 180 sq ft kitchen, Essential finish", async ({
    page,
  }) => {
    await open(page);
    await expect(estimator(page)).toBeVisible();
    await expect(roomSelect(page)).toHaveValue("kitchen");
    await expect(sqftInput(page)).toHaveValue("180");
    await expect(tierRadio(page, "Essential")).toBeChecked();
    await expect(
      page.getByRole("group", { name: "Options", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("group", { name: "Finish tier", exact: true })
        .or(page.getByRole("radiogroup", { name: "Finish tier" })),
    ).toBeVisible();
    await expect(resultRegion(page)).toContainText(DEFAULT_RANGE);
  });

  test("lists the line items with the base line for the default input", async ({
    page,
  }) => {
    await open(page);
    const items = resultRegion(page).getByRole("list", { name: "Line items" });
    await expect(items).toContainText("Kitchen, 180 sq ft, Essential finish");
    await expect(items).toContainText("$81,000");
  });

  test("the result is labelled Simulated and illustrative", async ({
    page,
  }) => {
    await open(page);
    await expectSimulatedBadge(resultRegion(page));
    await expect(resultRegion(page)).toContainText(
      "Estimate is illustrative: a starting range, not a quote.",
    );
  });

  test("the range sits in a polite live region", async ({ page }) => {
    await open(page);
    await expect(
      resultRegion(page).locator('[aria-live="polite"]', {
        hasText: DEFAULT_RANGE,
      }),
    ).toHaveCount(1);
  });

  test("a 120 sq ft primary bath at Premium is $78,400 – $99,800 with an $89,100 base line", async ({
    page,
  }) => {
    await open(page);
    await setPrimaryBathPremium(page);
    const items = resultRegion(page).getByRole("list", { name: "Line items" });
    await expect(items).toContainText(
      "Primary bath, 120 sq ft, Premium finish",
    );
    await expect(items).toContainText(PRIMARY_PREMIUM_BASE);
  });

  test("adding heated floors gives $81,200 – $103,400 and a Heated floors $3,200 line", async ({
    page,
  }) => {
    await open(page);
    await setPrimaryBathPremium(page);
    await optionBox(page, "Heated floors").check();
    await expect(resultRegion(page)).toContainText(HEATED_RANGE);
    const items = resultRegion(page).getByRole("list", { name: "Line items" });
    await expect(items).toContainText("Heated floors");
    await expect(items).toContainText("$3,200");
  });

  test("changing the tier re-prices the same room", async ({ page }) => {
    await open(page);
    await tierRadio(page, "Premium").check();
    await expect(resultRegion(page)).toContainText(KITCHEN_PREMIUM_RANGE);
    await tierRadio(page, "Bespoke").check();
    await expect(resultRegion(page)).toContainText(KITCHEN_BESPOKE_RANGE);
  });

  test("every change POSTs the current input as JSON", async ({ page }) => {
    await open(page);
    const bodies = trackEstimateRequests(page);

    await roomSelect(page).selectOption({ label: "Primary bath" });
    await expect
      .poll(() => bodies.at(-1))
      .toEqual({
        roomType: "primary-bath",
        sqft: 180,
        tier: "essential",
        options: [],
      });

    await tierRadio(page, "Premium").check();
    await expect.poll(() => bodies.at(-1)?.tier).toBe("premium");

    await optionBox(page, "Heated floors").check();
    await expect.poll(() => bodies.at(-1)?.options).toEqual(["heated-floors"]);

    await sqftInput(page).fill("120");
    await expect
      .poll(() => bodies.at(-1))
      .toEqual({
        roomType: "primary-bath",
        sqft: 120,
        tier: "premium",
        options: ["heated-floors"],
      });
    await expect(resultRegion(page)).toContainText(HEATED_RANGE);
  });

  test("steam shower is offered for Primary bath only and is dropped when the room changes", async ({
    page,
  }) => {
    await open(page);
    await expect(optionBox(page, "Steam shower")).toHaveCount(0);
    await expect(optionBox(page, "Custom cabinetry")).toBeVisible();

    await roomSelect(page).selectOption({ label: "Primary bath" });
    await expect(optionBox(page, "Steam shower")).toBeVisible();
    await expect(optionBox(page, "Custom cabinetry")).toHaveCount(0);
    await optionBox(page, "Steam shower").check();
    await expect(resultRegion(page)).toContainText("Steam shower");

    const bodies = trackEstimateRequests(page);
    await roomSelect(page).selectOption({ label: "Kitchen" });
    await expect(optionBox(page, "Steam shower")).toHaveCount(0);
    await expect
      .poll(() => bodies.at(-1))
      .toEqual({
        roomType: "kitchen",
        sqft: 180,
        tier: "essential",
        options: [],
      });
    await expect(resultRegion(page)).toContainText(DEFAULT_RANGE);
    await expect(resultRegion(page)).not.toContainText("Steam shower");

    await roomSelect(page).selectOption({ label: "Primary bath" });
    await expect(optionBox(page, "Steam shower")).not.toBeChecked();
  });

  test("a guest bath offers heated floors, lighting design and wall relocation only", async ({
    page,
  }) => {
    await open(page);
    await roomSelect(page).selectOption({ label: "Guest bath" });
    await expect(estimator(page).getByRole("checkbox")).toHaveCount(3);
    await expect(optionBox(page, "Heated floors")).toBeVisible();
    await expect(optionBox(page, "Lighting design")).toBeVisible();
    await expect(optionBox(page, "Wall relocation")).toBeVisible();
  });

  test("the handoff link carries the inputs, never amounts", async ({
    page,
  }) => {
    await open(page);
    await setPrimaryBathPremium(page);
    await optionBox(page, "Heated floors").check();
    await expect(resultRegion(page)).toContainText(HEATED_RANGE);
    const link = handoffLink(page);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", HANDOFF_HREF);
    expect(await link.getAttribute("href")).not.toContain("$");
  });

  test("the handoff link goes to the consult page with the estimate attached", async ({
    page,
  }) => {
    await open(page);
    await setPrimaryBathPremium(page);
    await optionBox(page, "Heated floors").check();
    await expect(resultRegion(page)).toContainText(HEATED_RANGE);
    await handoffLink(page).click();
    await expect(page).toHaveURL(/\/marrow\/consult\?/);
    await expect(
      page.getByRole("region", { name: "Your estimate" }),
    ).toContainText(HEATED_RANGE);
  });
});

test.describe("marrow estimator: invalid size", () => {
  for (const bad of ["10", "12a", "1e3", "120.5"]) {
    test(`'${bad}' shows the message, no range and no handoff link`, async ({
      page,
    }) => {
      await open(page);
      await sqftInput(page).fill(bad);
      await expect(estimator(page)).toContainText(SQFT_MESSAGE);
      await expect(sqftInput(page)).toHaveAttribute("aria-invalid", "true");
      await expect(resultRegion(page)).not.toContainText("$");
      await expect(handoffLink(page)).toHaveCount(0);
    });
  }

  test("an invalid size sends no request, even after the debounce", async ({
    page,
  }) => {
    await page.clock.install();
    await open(page);
    const bodies = trackEstimateRequests(page);
    for (const bad of ["10", "12a", "1e3", "120.5"]) {
      await sqftInput(page).fill(bad);
      await expect(estimator(page)).toContainText(SQFT_MESSAGE);
    }
    // Fast-forward past the 300 ms debounce; a late request would show up now.
    await page.clock.runFor(1000);
    await page.evaluate(() => 1);
    expect(bodies, "estimate requests for invalid sizes").toEqual([]);
  });

  test("a valid size after an invalid one restores the range and the link", async ({
    page,
  }) => {
    await open(page);
    await sqftInput(page).fill("12a");
    await expect(estimator(page)).toContainText(SQFT_MESSAGE);
    await sqftInput(page).fill("200");
    await expect(estimator(page)).not.toContainText(SQFT_MESSAGE);
    await expect(resultRegion(page)).toContainText("$");
    await expect(handoffLink(page)).toBeVisible();
  });

  test("the bounds 30 and 1,500 are accepted", async ({ page }) => {
    await open(page);
    for (const ok of ["30", "1500"]) {
      await sqftInput(page).fill(ok);
      await expect(estimator(page)).not.toContainText(SQFT_MESSAGE);
      await expect(handoffLink(page)).toBeVisible();
    }
  });
});

test.describe("marrow estimator: request ordering", () => {
  test("the latest input wins when an earlier response arrives late", async ({
    page,
  }) => {
    await open(page);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let premiumDone!: () => void;
    const premiumFinished = new Promise<void>((r) => (premiumDone = r));
    await page.route("**/api/sim/estimate", async (route) => {
      const body = JSON.parse(route.request().postData() ?? "{}");
      if (body.tier === "premium") {
        // Hold the first response until the second one has been applied.
        await gate;
        try {
          await route.continue();
        } catch {
          // The page aborted the stale request; nothing to deliver.
        }
        premiumDone();
        return;
      }
      await route.continue();
    });

    await tierRadio(page, "Premium").check();
    await tierRadio(page, "Bespoke").check();
    await expect(resultRegion(page)).toContainText(KITCHEN_BESPOKE_RANGE);

    release();
    await premiumFinished;
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(resolve)),
    );
    await expect(resultRegion(page)).toContainText(KITCHEN_BESPOKE_RANGE);
    await expect(resultRegion(page)).not.toContainText(KITCHEN_PREMIUM_RANGE);
  });
});

test.describe("marrow estimator: API failure", () => {
  test.use({
    allowedConsoleErrors: [
      /^console\.error: Failed to load resource.* @ \S*\/api\/sim\/estimate$/,
    ],
  });

  test("shows an error with Retry, then recovers", async ({ page }) => {
    await page.route("**/api/sim/estimate", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ simulated: true, error: "boom" }),
      }),
    );
    await page.goto("/marrow/estimate");
    await expect(resetButton(page)).toBeEnabled();
    await expect(
      estimator(page).getByText("Couldn't update the estimate"),
    ).toBeVisible();
    const retry = estimator(page).getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();
    await expect(handoffLink(page)).toHaveCount(0);

    await page.unroute("**/api/sim/estimate");
    await retry.click();
    await expect(resultRegion(page)).toContainText(DEFAULT_RANGE);
    await expect(
      estimator(page).getByText("Couldn't update the estimate"),
    ).toHaveCount(0);
  });
});
