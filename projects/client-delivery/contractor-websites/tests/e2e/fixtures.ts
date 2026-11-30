import { test as base, expect } from "@playwright/test";
import { TILE_GLOB, TRANSPARENT_PNG } from "./helpers/tiles";

type Options = {
  /** Console errors matching any of these patterns are ignored. Default: none. */
  allowedConsoleErrors: RegExp[];
  /** Map tile requests: "stub" answers with a transparent PNG, "block" aborts them. */
  tiles: "stub" | "block";
};

type Auto = {
  consoleGuard: void;
  tileRoutes: void;
};

/**
 * `test` with auto fixtures that (1) record console `error` messages and uncaught page
 * errors, failing the test if any (not allow-listed) occurred, and (2) route every
 * OpenStreetMap tile request so no test ever reaches the network.
 *
 * Console errors are recorded as `console.error: <text> @ <source url>` so a test can
 * allow-list a resource failure for one specific host.
 */
export const test = base.extend<Options & Auto>({
  allowedConsoleErrors: [[], { option: true }],
  tiles: ["stub", { option: true }],
  tileRoutes: [
    async ({ page, tiles }, use) => {
      await page.route(TILE_GLOB, (route) =>
        tiles === "block"
          ? route.abort("failed")
          : route.fulfill({
              status: 200,
              contentType: "image/png",
              body: Buffer.from(TRANSPARENT_PNG, "base64"),
            }),
      );
      await use();
    },
    { auto: true },
  ],
  consoleGuard: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error")
          errors.push(`console.error: ${msg.text()} @ ${msg.location().url}`);
      });
      page.on("pageerror", (err) => {
        errors.push(`pageerror: ${err.message}`);
      });
      await use();
      const unexpected = errors.filter(
        (e) => !allowedConsoleErrors.some((re) => re.test(e)),
      );
      expect(unexpected, "unexpected console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
