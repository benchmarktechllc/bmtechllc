import { test, expect } from "./fixtures";

/* Slice 15: the "/" chooser is neutral (its own --ch- tokens) and links to both concepts. Root project only. */

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "root", "root project only");
});

test("chooser: one h1, one link to each concept, prototype footer", async ({ page }) => {
  await page.goto("");
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await expect(page.locator('a[href$="/blueprint"], a[href$="/blueprint/"]')).toHaveCount(1);
  await expect(page.locator('a[href$="/control-room"], a[href$="/control-room/"]')).toHaveCount(1);
  await expect(page.getByRole("link", { name: /blueprint/i })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /control room/i })).toHaveCount(1);
  await expect(
    page
      .getByRole("contentinfo")
      .getByText("Prototype. All AI behaviour is simulated; examples are illustrative.", {
        exact: true,
      }),
  ).toBeVisible();
});

test("chooser: no concept tokens or classes in its markup (shared Tailwind sheet is bundled, so rules are not scanned)", async ({
  page,
}) => {
  await page.goto("");
  await expect(page.locator("h1:visible")).toHaveCount(1);
  const html = await page.content();
  expect(html).not.toMatch(/--(bp|cr)-/);
  const classes = await page.evaluate(() =>
    Array.from(document.body.querySelectorAll("[class]")).flatMap((e) =>
      Array.from(e.classList).filter((c) => /(^|[:-])(bp|cr)-/.test(c)),
    ),
  );
  expect(classes, "concept utility classes used by the chooser").toEqual([]);
  const rootVar = await page.evaluate(() =>
    getComputedStyle(document.querySelector(".ch-root") ?? document.body)
      .getPropertyValue("--ch-bg")
      .trim(),
  );
  expect(rootVar, "chooser defines its own --ch- tokens").not.toBe("");
});
