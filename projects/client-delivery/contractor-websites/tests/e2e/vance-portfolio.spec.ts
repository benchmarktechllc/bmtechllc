import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { loadProjects } from "./helpers/vance-data";

const items = (page: Page) =>
  page.getByRole("list", { name: "Projects" }).getByRole("listitem");

async function hydrated(page: Page): Promise<void> {
  await expect(page.getByLabel("Category", { exact: true })).toBeEnabled();
}

test.describe("vance portfolio filtering", () => {
  test("starts with all 9 projects and unfiltered controls", async ({
    page,
  }) => {
    await page.goto("/vance");
    await hydrated(page);
    await expect(items(page)).toHaveCount(9);
    await expect(page.getByText("Showing 9 of 9 projects")).toBeVisible();
  });

  test("filtering by Kitchens updates URL, list and count", async ({
    page,
  }) => {
    await page.goto("/vance");
    await hydrated(page);
    await page.getByLabel("Category", { exact: true }).selectOption("kitchens");
    await expect(page).toHaveURL(/\/vance\?category=kitchens$/);
    await expect(items(page)).toHaveCount(3);
    await expect(page.getByText("Showing 3 of 9 projects")).toBeVisible();
  });

  test("Kitchens + 2023 leaves one project", async ({ page }) => {
    await page.goto("/vance");
    await hydrated(page);
    await page.getByLabel("Category", { exact: true }).selectOption("kitchens");
    await page.getByLabel("Year", { exact: true }).selectOption("2023");
    await expect(items(page)).toHaveCount(1);
    await expect(page.getByText("Showing 1 of 9 projects")).toBeVisible();
  });

  test("Kitchens + 2019 shows the empty state and Clear filters resets", async ({
    page,
  }) => {
    await page.goto("/vance");
    await hydrated(page);
    await page.getByLabel("Category", { exact: true }).selectOption("kitchens");
    await page.getByLabel("Year", { exact: true }).selectOption("2019");
    await expect(
      page.getByText("No projects match these filters."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/vance$/);
    await expect(items(page)).toHaveCount(9);
  });

  test("a deep link preselects both filters", async ({ page }) => {
    await page.goto("/vance?category=kitchens&year=2023");
    await hydrated(page);
    await expect(page.getByLabel("Category", { exact: true })).toHaveValue(
      "kitchens",
    );
    await expect(page.getByLabel("Year", { exact: true })).toHaveValue("2023");
    await expect(items(page)).toHaveCount(1);
  });

  test("an invalid deep link is ignored", async ({ page }) => {
    await page.goto("/vance?category=pools&year=abc");
    await hydrated(page);
    await expect(items(page)).toHaveCount(9);
    await expect(page.getByLabel("Category", { exact: true })).toHaveValue("");
    await expect(
      page
        .getByLabel("Category", { exact: true })
        .getByRole("option", { name: "All categories" }),
    ).toBeAttached();
  });

  test("a project card discloses its summary", async ({ page }) => {
    await page.goto("/vance");
    await hydrated(page);
    const first = loadProjects()[0];
    const card = items(page).filter({ hasText: first.title }).first();
    await expect(page.getByText(first.summary, { exact: true })).toBeHidden();
    await card.locator("summary").click();
    await expect(page.getByText(first.summary, { exact: true })).toBeVisible();
  });

  test("changing a filter adds no history entry", async ({ page }) => {
    await page.goto("/vance");
    await hydrated(page);
    const before = await page.evaluate(() => history.length);
    await page.getByLabel("Category", { exact: true }).selectOption("kitchens");
    await expect(page).toHaveURL(/category=kitchens/);
    await page.getByLabel("Year", { exact: true }).selectOption("2023");
    await expect(page).toHaveURL(/year=2023/);
    expect(await page.evaluate(() => history.length)).toBe(before);
  });
});
