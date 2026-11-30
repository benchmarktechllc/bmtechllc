import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

interface Anim {
  name: string;
  durationMs: number;
  delayMs: number;
  opacity: string;
  transform: string;
}

/** First value of a CSS time list ("0.2s", "450ms", "1s, 2s") in milliseconds. */
async function readAnim(page: Page, selector: string): Promise<Anim[]> {
  return page.locator(selector).evaluateAll((els) => {
    const ms = (v: string): number => {
      const first = v.split(",")[0].trim();
      return first.endsWith("ms")
        ? parseFloat(first)
        : parseFloat(first) * 1000;
    };
    return els.map((el) => {
      const cs = getComputedStyle(el);
      return {
        name: cs.animationName,
        durationMs: ms(cs.animationDuration),
        delayMs: ms(cs.animationDelay),
        opacity: cs.opacity,
        transform: cs.transform,
      };
    });
  });
}

test.describe("halvorsen hero: motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the photo zooms slowly (animation of at least 8 seconds)", async ({
    page,
  }) => {
    await page.goto("/halvorsen");
    const [media] = await readAnim(page, "[data-hero-media]");
    expect(media.name).not.toBe("none");
    expect(media.durationMs).toBeGreaterThanOrEqual(8000);
  });

  test("the scrim has no animation", async ({ page }) => {
    await page.goto("/halvorsen");
    const [scrim] = await readAnim(page, "[data-hero-scrim]");
    expect(scrim, "scrim element").toBeDefined();
    expect(scrim.name).toBe("none");
  });

  test("the three headline lines reveal in order at 200, 450 and 700 ms", async ({
    page,
  }) => {
    await page.goto("/halvorsen");
    const lines = await readAnim(page, "[data-hero-line]");
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l.name).not.toBe("none");
    const delays = lines.map((l) => Math.round(l.delayMs));
    expect(delays).toEqual([200, 450, 700]);
  });
});

test.describe("halvorsen hero: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the static final state with no animation", async ({ page }) => {
    await page.goto("/halvorsen");
    const [media] = await readAnim(page, "[data-hero-media]");
    expect(media.name).toBe("none");
    expect(media.transform).toBe("none");

    const lines = await readAnim(page, "[data-hero-line]");
    expect(lines).toHaveLength(3);
    for (const l of lines) {
      expect(l.name).toBe("none");
      expect(l.opacity).toBe("1");
      expect(l.transform).toBe("none");
    }
  });

  test("the headline is fully visible immediately", async ({ page }) => {
    await page.goto("/halvorsen");
    await expect(page.locator("[data-hero-line]").first()).toBeVisible();
    await expect(page.locator("[data-hero-line]").last()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
      "opacity",
      "1",
    );
  });
});
