import { test as base, expect } from "@playwright/test";

type Options = {
  /** Console errors matching any of these patterns are ignored. Default: none. */
  allowedConsoleErrors: RegExp[];
};

type Auto = {
  consoleGuard: void;
};

/**
 * `test` with an auto fixture that records console `error` messages and uncaught
 * page errors, and fails the test if any (not allow-listed) occurred.
 */
export const test = base.extend<Options & Auto>({
  allowedConsoleErrors: [[], { option: true }],
  consoleGuard: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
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
