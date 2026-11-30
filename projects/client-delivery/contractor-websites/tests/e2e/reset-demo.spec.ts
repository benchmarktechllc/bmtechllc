import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { SITES } from "./helpers/sites";

const resetButton = (page: Page) =>
  page
    .getByRole("region", { name: "Demo banner" })
    .getByRole("button", { name: "Reset demo" });

async function seed(page: Page, keys: string[]): Promise<void> {
  await page.evaluate((ks) => {
    for (const k of ks) localStorage.setItem(k, "1");
  }, keys);
}

async function storageKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(localStorage).sort());
}

async function clickResetAndWaitForReload(page: Page): Promise<void> {
  await Promise.all([page.waitForEvent("load"), resetButton(page).click()]);
}

test.describe("Reset demo: before hydration", () => {
  test.use({ javaScriptEnabled: false });

  test("the button is disabled in the server-rendered HTML", async ({
    page,
  }) => {
    await page.goto("/vance");
    await expect(resetButton(page)).toBeDisabled();
  });
});

test.describe("Reset demo", () => {
  test("is enabled once hydrated", async ({ page }) => {
    await page.goto("/vance");
    await expect(resetButton(page)).toBeEnabled();
  });

  for (const site of SITES) {
    test(`on ${site.path} clears only demo:${site.id}:* keys`, async ({
      page,
    }) => {
      await page.goto(site.path);
      await expect(resetButton(page)).toBeEnabled();
      await seed(page, [
        `demo:${site.id}:a`,
        `demo:${site.id}:b`,
        "demo:zzz:a",
        `demo:${site.id}x:a`,
        "other",
      ]);
      await clickResetAndWaitForReload(page);
      expect(await storageKeys(page)).toEqual(
        ["demo:zzz:a", `demo:${site.id}x:a`, "other"].sort(),
      );
      await expect(resetButton(page)).toBeEnabled();
    });
  }

  test("on / clears every demo:* key and keeps others", async ({ page }) => {
    await page.goto("/");
    await expect(resetButton(page)).toBeEnabled();
    await seed(page, [
      "demo:vance:a",
      "demo:halvorsen:a",
      "demo:cinderwell:b",
      "other",
    ]);
    await clickResetAndWaitForReload(page);
    expect(await storageKeys(page)).toEqual(["other"]);
  });

  test("with empty storage it reloads without errors", async ({ page }) => {
    await page.goto("/marrow");
    await expect(resetButton(page)).toBeEnabled();
    expect(await storageKeys(page)).toEqual([]);
    await clickResetAndWaitForReload(page);
    await expect(resetButton(page)).toBeEnabled();
    expect(await storageKeys(page)).toEqual([]);
  });
});
