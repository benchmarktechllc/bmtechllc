import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { ROUTES } from "./helpers/sites";

test.describe("mobile layout", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile project only");
  });

  for (const route of ROUTES) {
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
