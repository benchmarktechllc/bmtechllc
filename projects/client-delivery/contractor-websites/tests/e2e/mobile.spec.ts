import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { PAGES } from "./helpers/sites";

test.describe("mobile layout", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile project only");
  });

  for (const route of PAGES) {
    test(`${route.path} has no horizontal overflow and a visible banner`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    });
  }

  test("vance booking slot buttons are at least 44px tall", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
    await page.goto("/vance/book");
    const slots = page
      .getByRole("region", { name: "Book a consultation" })
      .getByRole("button", { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), .* at / });
    await expect(slots.first()).toBeVisible();
    const n = await slots.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const box = await slots.nth(i).boundingBox();
      expect(box, `slot ${i} box`).not.toBeNull();
      expect(box!.height, `slot ${i} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("vance filter controls fit inside the viewport width", async ({
    page,
  }) => {
    await page.goto("/vance");
    const viewport = page.viewportSize()!;
    for (const name of ["Category", "Year"]) {
      const select = page.getByLabel(name, { exact: true });
      await expect(select).toBeVisible();
      const box = await select.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
    }
  });

  test("showcase cards stack in one column", async ({ page }) => {
    await page.goto("/");
    const cards = page
      .getByRole("list", { name: "Demo sites" })
      .getByRole("article");
    await expect(cards).toHaveCount(5);
    const boxes = [];
    for (let i = 0; i < 5; i++) {
      const box = await cards.nth(i).boundingBox();
      expect(box, `card ${i} box`).not.toBeNull();
      boxes.push(box!);
    }
    for (let i = 1; i < boxes.length; i++) {
      expect(
        Math.abs(boxes[i].x - boxes[0].x),
        `card ${i} x`,
      ).toBeLessThanOrEqual(1);
      expect(boxes[i].y, `card ${i} below previous`).toBeGreaterThanOrEqual(
        boxes[i - 1].y + boxes[i - 1].height - 1,
      );
    }
  });
});
