import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import { KESTREL, loadProjects } from "./helpers/halvorsen-data";
import { TILE_FAILURE_CONSOLE } from "./helpers/tiles";

const locations = (page: Page) =>
  page.getByRole("list", { name: "Project locations" });
const select = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true });

// Our code never calls console.error. The only tolerated message is the browser's own
// resource failure for an aborted OpenStreetMap tile request.
test.describe("halvorsen map: tiles blocked", () => {
  test.use({ tiles: "block", allowedConsoleErrors: [TILE_FAILURE_CONSOLE] });
  test.setTimeout(45_000);

  async function open(page: Page, url = "/halvorsen/projects"): Promise<void> {
    await page.goto(url);
    await expect(select(page, "Sector")).toBeEnabled();
    await expect(page.getByText("Map tiles couldn't load")).toBeVisible({
      timeout: 15_000,
    });
  }

  test("swaps the map for a notice and a list of all 4 projects", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator(".leaflet-container")).toHaveCount(0);
    await expect(locations(page).getByRole("listitem")).toHaveCount(4);
    for (const p of loadProjects()) {
      await expect(
        locations(page).getByRole("button", { name: new RegExp(p.title) }),
        p.title,
      ).toBeVisible();
    }
  });

  test("the fallback list follows the filters (Brooklyn + Healthcare leaves only Kestrel Point)", async ({
    page,
  }) => {
    await open(page);
    await select(page, "Sector").selectOption("healthcare");
    await select(page, "Borough").selectOption("brooklyn");
    await expect(locations(page).getByRole("listitem")).toHaveCount(1);
    await expect(
      locations(page).getByRole("button", {
        name: new RegExp(
          loadProjects().find((p) => p.id === KESTREL.id)!.title,
        ),
      }),
    ).toBeVisible();
    await expect(page.getByText("Showing 1 of 4 projects")).toBeVisible();
  });

  test("a deep link shows the filtered fallback list", async ({ page }) => {
    await open(page, "/halvorsen/projects?sector=healthcare&borough=brooklyn");
    await expect(locations(page).getByRole("listitem")).toHaveCount(1);
  });

  test("choosing a project in the list highlights its card", async ({
    page,
  }) => {
    await open(page);
    const kestrel = loadProjects().find((p) => p.id === KESTREL.id)!;
    await locations(page)
      .getByRole("button", { name: new RegExp(kestrel.title) })
      .click();
    await expect(
      page.locator(`[data-card-id="${KESTREL.id}"]`),
    ).toHaveAttribute("aria-current", "true");
  });

  test("the fallback state has no serious or critical a11y violations", async ({
    page,
  }) => {
    await open(page);
    await expectNoSeriousA11yViolations(page);
  });
});

test.describe("halvorsen map: tiles stubbed", () => {
  test("a healthy map never shows the fallback", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await expect(select(page, "Sector")).toBeEnabled();
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect(page.locator(".leaflet-marker-icon[data-pin-id]")).toHaveCount(
      4,
    );
    await expect(page.getByText("Map tiles couldn't load")).toHaveCount(0);
    await expect(locations(page)).toHaveCount(0);
  });

  test("shows the OpenStreetMap attribution", async ({ page }) => {
    await page.goto("/halvorsen/projects");
    await expect(
      page.getByRole("link", { name: "OpenStreetMap" }),
    ).toBeVisible();
  });
});
