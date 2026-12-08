import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/*
 * Slice 15 (SPEC section 11): the two concepts must look clearly different. For each page pair we
 * screenshot the viewport only, diff the PNGs on a canvas and require at least half of the pixels to
 * differ (any RGB channel by more than 32). Root project only.
 */

const PAIRS: [string, string, string][] = [
  ["home", "blueprint/", "control-room/"],
  ["catalog", "blueprint/catalog/", "control-room/agents/"],
];
const SIZES: [number, number][] = [
  [1280, 800],
  [360, 740],
];
const THRESHOLD = 0.5;
const CHANNEL_DELTA = 32;

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "root", "root project only");
});
test.use({ reducedMotion: "reduce" });

async function shoot(page: Page, route: string): Promise<Buffer> {
  await page.goto(route);
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  return page.screenshot({ fullPage: false });
}

for (const [w, h] of SIZES) {
  test.describe(`distinct at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    for (const [name, a, b] of PAIRS) {
      test(`${name}: ${a} vs ${b}`, async ({ page }) => {
        const pngA = await shoot(page, a);
        const pngB = await shoot(page, b);
        const ratio = await page.evaluate(
          async ({ ua, ub, delta }) => {
            const load = (src: string) =>
              new Promise<HTMLImageElement>((res, rej) => {
                const img = new Image();
                img.onload = () => res(img);
                img.onerror = () => rej(new Error("image load failed"));
                img.src = src;
              });
            const [ia, ib] = await Promise.all([load(ua), load(ub)]);
            const W = Math.min(ia.width, ib.width);
            const H = Math.min(ia.height, ib.height);
            const data = (img: HTMLImageElement) => {
              const c = document.createElement("canvas");
              c.width = W;
              c.height = H;
              const ctx = c.getContext("2d")!;
              ctx.drawImage(img, 0, 0);
              return ctx.getImageData(0, 0, W, H).data;
            };
            const da = data(ia);
            const db = data(ib);
            let diff = 0;
            for (let p = 0; p < da.length; p += 4) {
              if (
                Math.abs(da[p]! - db[p]!) > delta ||
                Math.abs(da[p + 1]! - db[p + 1]!) > delta ||
                Math.abs(da[p + 2]! - db[p + 2]!) > delta
              )
                diff++;
            }
            return diff / (W * H);
          },
          {
            ua: `data:image/png;base64,${pngA.toString("base64")}`,
            ub: `data:image/png;base64,${pngB.toString("base64")}`,
            delta: CHANNEL_DELTA,
          },
        );
        console.log(`distinct ${name} ${w}x${h}: ${(ratio * 100).toFixed(1)}% pixels differ`);
        expect(ratio).toBeGreaterThanOrEqual(THRESHOLD);
      });
    }
  });
}
