import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import {
  centerOf,
  frameBox,
  resetButton,
  sliders,
  touchDrag,
  valueOf,
} from "./helpers/marrow";
import { loadMarrow } from "./helpers/marrow-data";

const PAIRS = [0, 1];

async function open(page: Page, index: number): Promise<Locator> {
  await page.goto("/marrow");
  await expectDemoBanner(page);
  // The enabled Reset button shows the page has hydrated, so pointer and key input take effect.
  await expect(resetButton(page)).toBeEnabled();
  const slider = sliders(page).nth(index);
  await expect(slider).toBeVisible();
  await slider.scrollIntoViewIfNeeded();
  return slider;
}

test.describe("marrow before/after sliders", () => {
  test("the page has one slider per before/after pair (two)", async ({
    page,
  }) => {
    const { beforeAfter } = await loadMarrow();
    expect(beforeAfter).toHaveLength(2);
    await page.goto("/marrow");
    await expect(sliders(page)).toHaveCount(2);
  });

  for (const i of PAIRS) {
    test.describe(`pair ${i + 1}`, () => {
      test("is a slider named for its pair with range 0 to 100, starting at 50", async ({
        page,
      }) => {
        const slider = await open(page, i);
        await expect(slider).toHaveAttribute(
          "aria-label",
          /: before and after$/,
        );
        await expect(slider).toHaveAttribute("aria-valuemin", "0");
        await expect(slider).toHaveAttribute("aria-valuemax", "100");
        await expect(slider).toHaveAttribute("aria-valuenow", "50");
        await expect(slider).toHaveAttribute(
          "aria-valuetext",
          "Before 50%, after 50%",
        );
      });

      test("is reachable by keyboard (tabindex 0)", async ({ page }) => {
        const slider = await open(page, i);
        await slider.focus();
        await expect(slider).toBeFocused();
        await expect(slider).toHaveAttribute("tabindex", "0");
      });

      test("ArrowRight moves up by 5", async ({ page }) => {
        const slider = await open(page, i);
        await slider.focus();
        await page.keyboard.press("ArrowRight");
        await expect(slider).toHaveAttribute("aria-valuenow", "55");
      });

      test("ArrowLeft twice moves down by 10", async ({ page }) => {
        const slider = await open(page, i);
        await slider.focus();
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        await expect(slider).toHaveAttribute("aria-valuenow", "40");
      });

      test("ArrowUp and ArrowDown also step by 5", async ({ page }) => {
        const slider = await open(page, i);
        await slider.focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        await expect(slider).toHaveAttribute("aria-valuenow", "45");
        await page.keyboard.press("ArrowUp");
        await expect(slider).toHaveAttribute("aria-valuenow", "50");
        await page.keyboard.press("ArrowDown");
        await expect(slider).toHaveAttribute("aria-valuenow", "45");
      });

      test("Home goes to 0 and End goes to 100, and keys stop at the ends", async ({
        page,
      }) => {
        const slider = await open(page, i);
        await slider.focus();
        await page.keyboard.press("Home");
        await expect(slider).toHaveAttribute("aria-valuenow", "0");
        await expect(slider).toHaveAttribute(
          "aria-valuetext",
          "Before 0%, after 100%",
        );
        await page.keyboard.press("ArrowLeft");
        await expect(slider).toHaveAttribute("aria-valuenow", "0");
        await page.keyboard.press("End");
        await expect(slider).toHaveAttribute("aria-valuenow", "100");
        await expect(slider).toHaveAttribute(
          "aria-valuetext",
          "Before 100%, after 0%",
        );
        await page.keyboard.press("ArrowRight");
        await expect(slider).toHaveAttribute("aria-valuenow", "100");
      });

      test("the handle's hit area is at least 44 by 44", async ({ page }) => {
        const slider = await open(page, i);
        const box = await slider.boundingBox();
        expect(box, "handle box").not.toBeNull();
        expect(box!.width, "width").toBeGreaterThanOrEqual(44);
        expect(box!.height, "height").toBeGreaterThanOrEqual(44);
      });

      test("the frame disables horizontal panning and the images are not draggable", async ({
        page,
      }) => {
        const slider = await open(page, i);
        await frameBox(slider); // asserts an ancestor has touch-action: pan-y
        const info = await slider.evaluate((el) => {
          let n: HTMLElement | null = el as HTMLElement;
          while (n && getComputedStyle(n).touchAction !== "pan-y")
            n = n.parentElement;
          const imgs = Array.from(n?.querySelectorAll("img") ?? []);
          return {
            count: imgs.length,
            draggable: imgs.map((x) => x.draggable),
          };
        });
        expect(info.count, "before and after images in the frame").toBe(2);
        expect(info.draggable).toEqual([false, false]);
      });

      test("shows visible Before and After captions", async ({ page }) => {
        await open(page, i);
        const section = page.locator("#before-after");
        await expect(
          section.getByText("Before", { exact: true }).nth(i),
        ).toBeVisible();
        await expect(
          section.getByText("After", { exact: true }).nth(i),
        ).toBeVisible();
      });
    });
  }

  test.describe("pointer input (desktop)", () => {
    test.beforeEach(({}, testInfo) => {
      test.skip(
        testInfo.project.name !== "desktop",
        "mouse drag: desktop only",
      );
    });

    for (const i of PAIRS) {
      test(`pair ${i + 1}: dragging the handle with the mouse to 25% sets about 25`, async ({
        page,
      }) => {
        const slider = await open(page, i);
        const frame = await frameBox(slider);
        const from = await centerOf(slider);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(frame.x + frame.width * 0.25, from.y, {
          steps: 10,
        });
        await page.mouse.up();
        const v = await valueOf(slider);
        expect(v).toBeGreaterThanOrEqual(22);
        expect(v).toBeLessThanOrEqual(28);
        expect(Number.isInteger(v)).toBe(true);
      });

      test(`pair ${i + 1}: clicking the frame at 75% jumps the handle there`, async ({
        page,
      }) => {
        const slider = await open(page, i);
        const frame = await frameBox(slider);
        await page.mouse.click(
          frame.x + frame.width * 0.75,
          frame.y + frame.height / 2,
        );
        const v = await valueOf(slider);
        expect(v).toBeGreaterThanOrEqual(72);
        expect(v).toBeLessThanOrEqual(78);
      });

      test(`pair ${i + 1}: dragging past either edge clamps to 0 and 100`, async ({
        page,
      }) => {
        const slider = await open(page, i);
        const frame = await frameBox(slider);
        const y = frame.y + frame.height / 2;
        let from = await centerOf(slider);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(frame.x - 80, y, { steps: 10 });
        await page.mouse.up();
        await expect(slider).toHaveAttribute("aria-valuenow", "0");

        from = await centerOf(slider);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(frame.x + frame.width + 80, y, { steps: 10 });
        await page.mouse.up();
        await expect(slider).toHaveAttribute("aria-valuenow", "100");
      });
    }
  });

  test.describe("touch input (mobile)", () => {
    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name !== "mobile", "touch drag: mobile only");
    });

    for (const i of PAIRS) {
      test(`pair ${i + 1}: a touch drag of the handle to 80% sets about 80`, async ({
        page,
      }) => {
        const slider = await open(page, i);
        const frame = await frameBox(slider);
        const from = await centerOf(slider);
        await touchDrag(page, from, {
          x: frame.x + frame.width * 0.8,
          y: from.y,
        });
        const v = await valueOf(slider);
        expect(v).toBeGreaterThanOrEqual(77);
        expect(v).toBeLessThanOrEqual(83);
      });

      test(`pair ${i + 1}: a vertical swipe scrolls the page and leaves the slider at 50`, async ({
        page,
      }) => {
        const slider = await open(page, i);
        const frame = await frameBox(slider);
        const x = frame.x + frame.width * 0.3;
        const y = Math.min(
          frame.y + frame.height * 0.7,
          page.viewportSize()!.height - 40,
        );
        const before = await page.evaluate(() => window.scrollY);
        await touchDrag(page, { x, y }, { x, y: y - 160 });
        await expect
          .poll(() => page.evaluate(() => window.scrollY))
          .not.toBe(before);
        await expect(slider).toHaveAttribute("aria-valuenow", "50");
      });
    }
  });
});
