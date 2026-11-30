import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import {
  NOW,
  THU_11,
  attachedEstimate,
  lightbox,
  resetButton,
  resultRegion,
  roomSelect,
  sqftInput,
  tierRadio,
} from "./helpers/marrow";
import {
  HANDOFF_QUERY,
  HEATED_RANGE,
  PRIMARY_PREMIUM_RANGE,
} from "./helpers/marrow-data";
import { ROUTES } from "./helpers/sites";

// Run with `npm run screenshots`. Output is gitignored.
for (const route of ROUTES) {
  test(
    `screenshot ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-0/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}

// Slice 2: Halvorsen Pierce. Map tiles are stubbed by the fixture (transparent), so pins sit on a blank map.
const SLICE_2 = [
  { name: "halvorsen-home", path: "/halvorsen" },
  {
    name: "halvorsen-projects",
    path: "/halvorsen/projects?sector=healthcare&borough=brooklyn",
  },
  {
    name: "halvorsen-case-study",
    path: "/halvorsen/case-studies/kestrel-point-medical-pavilion",
  },
  { name: "halvorsen-rfp-errors", path: "/halvorsen/rfp" },
];
for (const route of SLICE_2) {
  test(
    `screenshot slice 2 ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      if (route.name === "halvorsen-projects") {
        await expect(page.getByLabel("Sector", { exact: true })).toHaveValue(
          "healthcare",
        );
        await expect(
          page.locator(".leaflet-marker-icon[data-pin-id]"),
        ).toHaveCount(1);
      }
      if (route.name === "halvorsen-rfp-errors") {
        const f = page.getByRole("form", { name: "Request for proposal" });
        await expect(
          page
            .getByRole("region", { name: "Demo banner" })
            .getByRole("button", { name: "Reset demo" }),
        ).toBeEnabled();
        await f.locator('button[type="submit"]').click();
        await expect(
          page.getByRole("alert").filter({ hasText: "There is a problem" }),
        ).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-2/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}

// Slice 3: Atelier Marrow. Dates are pinned so the consult calendar is stable.
const SLICE_3 = [
  { name: "marrow-home", path: "/marrow" },
  { name: "marrow-hero", path: "/marrow" },
  { name: "marrow-estimate", path: "/marrow/estimate" },
  { name: "marrow-consult", path: `/marrow/consult?${HANDOFF_QUERY}` },
  { name: "marrow-lightbox", path: "/marrow" },
];
for (const route of SLICE_3) {
  test(
    `screenshot slice 3 ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.clock.setFixedTime(NOW);
      await page.goto(route.path);
      await expectDemoBanner(page);
      await expect(resetButton(page)).toBeEnabled();
      if (route.name === "marrow-estimate") {
        // The estimator opens on its defaults; show a priced primary bath instead.
        await roomSelect(page).selectOption({ label: "Primary bath" });
        await sqftInput(page).fill("120");
        await tierRadio(page, "Premium").check();
        await expect(resultRegion(page)).toContainText(PRIMARY_PREMIUM_RANGE);
      }
      if (route.name === "marrow-consult") {
        await expect(
          page.getByRole("button", { name: THU_11, exact: true }),
        ).toBeVisible();
        await expect(attachedEstimate(page)).toContainText(HEATED_RANGE);
      }
      if (route.name === "marrow-lightbox") {
        await page.getByRole("tabpanel").getByRole("button").first().click();
        await expect(lightbox(page)).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-3/${testInfo.project.name}-${route.name}.png`,
        // The hero and the open lightbox are viewport-sized shots; the rest are full pages.
        fullPage:
          route.name !== "marrow-hero" && route.name !== "marrow-lightbox",
      });
    },
  );
}

// Slice 1b: Vance restyle. Same routes as slice 1, new output folder.
const SLICE_1B = [
  { name: "vance-home", path: "/vance" },
  { name: "vance-filtered", path: "/vance?category=kitchens" },
  { name: "vance-book", path: "/vance/book" },
  { name: "vance-print", path: "/vance/portfolio/print" },
];
for (const route of SLICE_1B) {
  test(
    `screenshot slice 1b ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
      await page.goto(route.path);
      await expectDemoBanner(page);
      if (route.name === "vance-book") {
        await expect(
          page.getByRole("button", { name: "Thu, Dec 10 at 10:00" }),
        ).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-1b/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}

// Slice 1: Teodor Vance. Dates are pinned so the booking calendar is stable.
const SLICE_1 = [
  { name: "vance-home", path: "/vance" },
  { name: "vance-filtered", path: "/vance?category=kitchens" },
  { name: "vance-book", path: "/vance/book" },
  { name: "vance-print", path: "/vance/portfolio/print" },
];
for (const route of SLICE_1) {
  test(
    `screenshot slice 1 ${route.name}`,
    { tag: "@screenshot" },
    async ({ page }, testInfo) => {
      await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
      await page.goto(route.path);
      await expectDemoBanner(page);
      if (route.name === "vance-book") {
        await expect(
          page.getByRole("button", { name: "Thu, Dec 10 at 10:00" }),
        ).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `tests/screenshots/slice-1/${testInfo.project.name}-${route.name}.png`,
        fullPage: true,
      });
    },
  );
}
