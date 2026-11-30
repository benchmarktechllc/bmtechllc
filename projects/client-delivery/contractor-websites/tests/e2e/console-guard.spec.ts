import { test, expect } from "./fixtures";

// Self-tests for the console-error guard. These need no app routes.

test.describe("console guard", () => {
  test("a console.error fails the test (guard works)", async ({ page }) => {
    test.fail();
    await page.setContent("<p>guard</p>");
    await page.evaluate(() => console.error("boom: unexpected"));
  });

  test("an uncaught page error fails the test (guard works)", async ({
    page,
  }) => {
    test.fail();
    await page.setContent("<p>guard</p>");
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error("uncaught boom");
      }, 0);
    });
    // Resolves after the throwing timer (timers fire in order).
    await page.evaluate(() => new Promise((r) => setTimeout(r, 0)));
  });

  test.describe("allowedConsoleErrors", () => {
    test.use({ allowedConsoleErrors: [/expected noise/] });

    test("suppresses a matching console.error", async ({ page }) => {
      await page.setContent("<p>guard</p>");
      await page.evaluate(() => console.error("expected noise from a test"));
    });
  });

  test("clean page passes", async ({ page }) => {
    await page.setContent("<p>clean</p>");
    await expect(page.getByText("clean")).toBeVisible();
  });
});
