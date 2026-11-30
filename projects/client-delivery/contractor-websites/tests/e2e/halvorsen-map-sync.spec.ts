import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { KESTREL, loadProjects } from "./helpers/halvorsen-data";

const PINS = ".leaflet-marker-icon[data-pin-id]";
const pins = (page: Page) => page.locator(PINS);
const pin = (page: Page, id: string) =>
  page.locator(`${PINS}[data-pin-id="${id}"]`);
const card = (page: Page, id: string) => page.locator(`[data-card-id="${id}"]`);
const select = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true });
const mapRegion = (page: Page) =>
  page.getByRole("region", { name: "Project map" });

async function ready(page: Page, url = "/halvorsen/projects"): Promise<void> {
  await page.goto(url);
  await expect(select(page, "Sector")).toBeEnabled();
}

async function pinIds(page: Page): Promise<string[]> {
  const ids = await pins(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-pin-id") ?? ""),
  );
  return ids.sort();
}

async function visibleCardIds(page: Page): Promise<string[]> {
  const ids = await page
    .getByRole("list", { name: "Projects" })
    .getByRole("listitem")
    .locator("[data-card-id]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-card-id") ?? ""));
  return ids.sort();
}

test.describe("halvorsen map: pins follow filters", () => {
  test("shows one pin per project initially", async ({ page }) => {
    await ready(page);
    await expect(mapRegion(page)).toBeVisible();
    await expect(pins(page)).toHaveCount(loadProjects().length);
    await expect(pins(page)).toHaveCount(4);
  });

  test("pins are focusable buttons named after the project and borough", async ({
    page,
  }) => {
    await ready(page);
    const kestrel = loadProjects().find((p) => p.id === KESTREL.id)!;
    const el = pin(page, KESTREL.id);
    await expect(el).toHaveAttribute("role", "button");
    await expect(el).toHaveAttribute(
      "aria-label",
      `${kestrel.title}, ${kestrel.borough}`,
    );
    await expect(el).toHaveAttribute("data-selected", "false");
    await expect(el).toHaveAttribute("aria-pressed", "false");
  });

  const combos: {
    name: string;
    query: Record<string, string>;
    expected: number;
  }[] = [
    {
      name: "Healthcare + Brooklyn",
      query: { Sector: "healthcare", Borough: "brooklyn" },
      expected: 1,
    },
    {
      name: "Healthcare + Brooklyn + 2024",
      query: { Sector: "healthcare", Borough: "brooklyn", Year: "2024" },
      expected: 1,
    },
    {
      name: "Education + Queens",
      query: { Sector: "education", Borough: "queens" },
      expected: 0,
    },
    { name: "Value band $150M+", query: { "Value band": "150m" }, expected: 2 },
  ];
  for (const c of combos) {
    test(`${c.name} shows ${c.expected} pin(s) matching the visible cards`, async ({
      page,
    }) => {
      await ready(page);
      await expect(pins(page)).toHaveCount(4);
      for (const [label, value] of Object.entries(c.query)) {
        await select(page, label).selectOption(value);
      }
      await expect(pins(page)).toHaveCount(c.expected);
      expect(await pinIds(page)).toEqual(await visibleCardIds(page));
      await expect(
        page.getByText(`Showing ${c.expected} of 4 projects`),
      ).toBeVisible();
    });
  }

  test("a filter changed right after hydration still ends with the right pins", async ({
    page,
  }) => {
    await ready(page);
    await select(page, "Sector").selectOption("healthcare");
    await expect(pins(page)).toHaveCount(2);
    expect(await pinIds(page)).toEqual(await visibleCardIds(page));
  });

  test("a deep link renders only the filtered pins (Kestrel Point)", async ({
    page,
  }) => {
    await ready(page, "/halvorsen/projects?sector=healthcare&borough=brooklyn");
    await expect(pins(page)).toHaveCount(1);
    await expect(pin(page, KESTREL.id)).toBeVisible();
    expect(await pinIds(page)).toEqual(await visibleCardIds(page));
  });

  test("clearing the filters restores all 4 pins", async ({ page }) => {
    await ready(page);
    await select(page, "Sector").selectOption("healthcare");
    await expect(pins(page)).toHaveCount(2);
    await select(page, "Sector").selectOption("");
    await expect(pins(page)).toHaveCount(4);
  });
});

test.describe("halvorsen map: pin and card selection stay in sync", () => {
  test("clicking a pin highlights its card and scrolls it into view", async ({
    page,
  }) => {
    await ready(page);
    await expect(pins(page)).toHaveCount(4);
    const projects = loadProjects();
    const last = projects[projects.length - 1];
    // With only 4 cards the last one may already be on screen, so no "off-screen first" precondition.
    await pin(page, last.id).click();

    await expect(pin(page, last.id)).toHaveAttribute("data-selected", "true");
    await expect(pin(page, last.id)).toHaveAttribute("aria-pressed", "true");
    await expect(card(page, last.id)).toHaveAttribute("aria-current", "true");
    await expect(card(page, last.id)).toBeInViewport();
    await expect(
      page.locator('[data-card-id][aria-current="true"]'),
    ).toHaveCount(1);
  });

  test("clicking another pin moves the selection", async ({ page }) => {
    await ready(page);
    await expect(pins(page)).toHaveCount(4);
    const [a, b] = loadProjects();
    await pin(page, a.id).click();
    await expect(card(page, a.id)).toHaveAttribute("aria-current", "true");
    await pin(page, b.id).click();
    await expect(card(page, b.id)).toHaveAttribute("aria-current", "true");
    await expect(card(page, a.id)).not.toHaveAttribute("aria-current", "true");
    await expect(pin(page, a.id)).toHaveAttribute("data-selected", "false");
    await expect(pin(page, a.id)).toHaveAttribute("aria-pressed", "false");
    await expect(pin(page, b.id)).toHaveAttribute("data-selected", "true");
    await expect(pin(page, b.id)).toHaveAttribute("aria-pressed", "true");
  });

  test("Enter on a focused pin selects it", async ({ page }) => {
    await ready(page);
    await expect(pins(page)).toHaveCount(4);
    await pin(page, KESTREL.id).focus();
    await page.keyboard.press("Enter");
    await expect(pin(page, KESTREL.id)).toHaveAttribute(
      "data-selected",
      "true",
    );
    await expect(card(page, KESTREL.id)).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test('a card\'s "Show <title> on map" button selects the pin and brings the map into view', async ({
    page,
  }) => {
    await ready(page);
    await expect(pins(page)).toHaveCount(4);
    const projects = loadProjects();
    const last = projects[projects.length - 1];
    await card(page, last.id).scrollIntoViewIfNeeded();
    await page
      .getByRole("button", { name: `Show ${last.title} on map` })
      .click();
    await expect(pin(page, last.id)).toHaveAttribute("data-selected", "true");
    await expect(pin(page, last.id)).toHaveAttribute("aria-pressed", "true");
    await expect(card(page, last.id)).toHaveAttribute("aria-current", "true");
    await expect(mapRegion(page)).toBeInViewport();
  });

  test("filtering out the selected project clears the selection", async ({
    page,
  }) => {
    await ready(page);
    await expect(pins(page)).toHaveCount(4);
    await pin(page, KESTREL.id).click();
    await expect(card(page, KESTREL.id)).toHaveAttribute(
      "aria-current",
      "true",
    );

    await select(page, "Sector").selectOption("education");
    await expect(pins(page)).toHaveCount(1);
    await expect(
      page.locator('[data-card-id][aria-current="true"]'),
    ).toHaveCount(0);
    await expect(page.locator(`${PINS}[data-selected="true"]`)).toHaveCount(0);
    await expect(page.locator(`${PINS}[aria-pressed="true"]`)).toHaveCount(0);
  });
});
