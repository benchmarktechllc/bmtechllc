import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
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
