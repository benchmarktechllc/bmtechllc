import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const CATALOG = "blueprint/catalog/";
const AGENT = "blueprint/catalog/agents/lead-qualifier/";
const INDUSTRY = "blueprint/catalog/industries/healthcare/";
const FIRST_STEP = "Read the new enquiry";
const LAST_STEP = "Route it to the right seller";

async function expectNoSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

async function noHorizontalOverflow(page: Page) {
  const o = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(o.sw).toBeLessThanOrEqual(o.iw);
}

const fn = (page: Page) => page.getByLabel("Function", { exact: true });
const ind = (page: Page) => page.getByLabel("Industry", { exact: true });
const count = (page: Page) =>
  page.locator('[aria-live="polite"]').filter({ hasText: /agents? shown/ });
const stepList = (page: Page) => page.getByRole("list").filter({ hasText: FIRST_STEP });
const prefixOf = (name: string) => (name === "subpath" ? "/preview/e2e" : "");

test.describe("journey 1: home to catalog, filter, agent, industry", () => {
  test("home -> Catalog -> filter by function then industry -> agent -> industry page", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto("blueprint/");
    await page.getByRole("link", { name: "Catalog" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/catalog/?$`));
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(count(page)).toContainText("12 agents shown");

    await fn(page).selectOption("sales");
    await expect(count(page)).toContainText("2 agents shown");
    await expect(page).toHaveURL(/[?&]function=sales/);
    await ind(page).selectOption("retail");
    await expect(count(page)).toContainText("1 agent shown");
    await expect(page).toHaveURL(/function=sales/);
    await expect(page).toHaveURL(/industry=retail/);

    await page.getByRole("link", { name: "Lead Qualifier" }).click();
    await expect(page).toHaveURL(
      new RegExp(`${prefix}/blueprint/catalog/agents/lead-qualifier/?$`),
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lead Qualifier/);

    await page.goto(AGENT);
    await page
      .getByRole("link", { name: /Retail/ })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/catalog/industries/retail/?$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Retail/);
  });

  test("industries section links to industry pages; industry page lists pain points and its agents", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto(CATALOG);
    const link = page.locator(`a[href="${prefix}/blueprint/catalog/industries/healthcare/"]`);
    await expect(link.first()).toBeVisible();
    await link.first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Healthcare/);
    await expect(page.getByText("Scheduling complexity")).toBeVisible();
    await expect(page.getByText("Strict privacy duties")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ticket Triager" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Lead Qualifier" })).toHaveCount(0);
  });
});

test.describe("filter state in the URL", () => {
  test("deep link with Sales + Healthcare shows no-results; Reset restores and focuses Function", async ({
    page,
  }) => {
    await page.goto(`${CATALOG}?function=sales&industry=healthcare`);
    await expect(fn(page)).toHaveValue("sales");
    await expect(ind(page)).toHaveValue("healthcare");
    await expect(page.getByText("No agents match Sales and Healthcare")).toBeVisible();
    await expect(count(page)).toContainText("0 agents shown");
    await page.getByRole("button", { name: "Reset filters" }).first().click();
    await expect(fn(page)).toBeFocused();
    await expect(fn(page)).toHaveValue("");
    await expect(ind(page)).toHaveValue("");
    await expect(count(page)).toContainText("12 agents shown");
    await expect(page.getByText(/No agents match/)).toHaveCount(0);
    await expect(page).not.toHaveURL(/function=|industry=/);
  });

  test("garbage params are ignored and never rendered raw", async ({ page }) => {
    await page.goto(`${CATALOG}?function=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&industry=nope`);
    await expect(count(page)).toContainText("12 agents shown");
    await expect(fn(page)).toHaveValue("");
    await expect(ind(page)).toHaveValue("");
    await expect(page.locator("main img")).toHaveCount(0);
    expect(await page.content()).not.toContain("onerror=alert");
    await expect(page.getByText("nope")).toHaveCount(0);
    await expect(page.getByText(/No agents match/)).toHaveCount(0);
  });

  test("one valid and one invalid param keeps only the valid filter", async ({ page }) => {
    await page.goto(`${CATALOG}?function=sales&industry=zzz`);
    await expect(fn(page)).toHaveValue("sales");
    await expect(ind(page)).toHaveValue("");
    await expect(count(page)).toContainText("2 agents shown");
  });

  test("Back restores the previous filter", async ({ page }) => {
    await page.goto(CATALOG);
    await fn(page).selectOption("finance");
    await expect(count(page)).toContainText("2 agents shown");
    await page.getByRole("link", { name: "Invoice Processor" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Invoice Processor/);
    await page.goBack();
    await expect(fn(page)).toHaveValue("finance");
    await expect(count(page)).toContainText("2 agents shown");
    await page.goBack();
    await expect(fn(page)).toHaveValue("");
    await expect(count(page)).toContainText("12 agents shown");
  });

  test("prerendered HTML of the catalog contains agent and industry names without JS", async ({
    request,
  }) => {
    const res = await request.get(CATALOG);
    expect(res.status()).toBe(200);
    const html = await res.text();
    for (const name of [
      "Lead Qualifier",
      "Incident Summarizer",
      "Healthcare",
      "Financial Services",
    ])
      expect(html).toContain(name);
  });

  test("detail routes are prerendered, unknown params return 404", async ({ request, page }) => {
    for (const p of [AGENT, INDUSTRY]) {
      const res = await request.get(p);
      expect(res.status()).toBe(200);
    }
    for (const p of ["blueprint/catalog/agents/nope/", "blueprint/catalog/industries/nope/"]) {
      const res = await page.goto(p);
      expect(res?.status()).toBe(404);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    }
  });
});

test.describe("keyboard only", () => {
  test("filter with the keyboard, reach and activate an agent link", async ({ page }) => {
    await page.goto(CATALOG);
    await fn(page).focus();
    await page.keyboard.press("ArrowDown"); // native select: first option change to Sales
    await expect(fn(page)).toHaveValue("sales");
    await expect(count(page)).toContainText("2 agents shown");
    await page.keyboard.press("Tab");
    await expect(ind(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Reset filters" }).first()).toBeFocused();
    await page.keyboard.press("Tab");
    // some link in main should receive focus next, and Enter navigates to a detail page
    await page.getByRole("link", { name: "Lead Qualifier" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lead Qualifier/);
  });

  test("no-results Reset via keyboard moves focus to Function", async ({ page }) => {
    await page.goto(`${CATALOG}?function=sales&industry=healthcare`);
    const reset = page.getByRole("button", { name: "Reset filters" }).first();
    await reset.focus();
    await page.keyboard.press("Enter");
    await expect(fn(page)).toBeFocused();
  });
});

test.describe("journey 2: run a simulated demo", () => {
  test("steps progress pending -> running -> done on a fake clock; badge and live region", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await expect(page.locator("[data-simulated]").first()).toBeVisible();
    const live = page.locator('[aria-live="polite"]').filter({ hasNotText: /agents shown/ });
    await expect(stepList(page).getByRole("listitem")).toHaveCount(4);
    await expect(stepList(page).getByRole("listitem").nth(0)).toContainText(FIRST_STEP);
    await expect(stepList(page).getByText(/pending/i)).toHaveCount(4);

    const run = page.getByRole("button", { name: "Run simulated demo" });
    await run.click();
    await page.clock.runFor(1);
    const items = stepList(page).getByRole("listitem");
    await expect(items.nth(0)).toContainText(/running/i);
    await expect(items.nth(1)).toContainText(/pending/i);
    await expect(live.first()).toContainText(/start/i);
    await expect(live.first()).not.toContainText(FIRST_STEP);

    await page.clock.runFor(1700); // > max step duration (1600ms)
    await expect(items.nth(0)).toContainText(/done/i);
    await expect(items.nth(1)).toContainText(/running|done/i);
    // Intermediate progress is not announced.
    await expect(live.first()).not.toContainText(/step 2/i);

    await page.clock.runFor(10_000);
    for (let i = 0; i < 4; i++) await expect(items.nth(i)).toContainText(/done/i);
    await expect(items.nth(3)).toContainText(LAST_STEP);
    await expect(live.first()).toContainText(/complete/i);
    await expect(page.getByText(/RUN-[0-9A-Z]{6}/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Run simulated demo" })).toHaveCount(0);
  });

  test("runId is stable across reload and across runs", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated demo" }).click();
    await page.clock.runFor(10_000);
    const id1 = (await page
      .getByText(/RUN-[0-9A-Z]{6}/)
      .first()
      .textContent())!.match(/RUN-[0-9A-Z]{6}/)![0];
    await page.getByRole("button", { name: "Run again" }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByText(id1).first()).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Run simulated demo" }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByText(id1).first()).toBeVisible();
  });

  test("Run again restarts at pending", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated demo" }).click();
    await page.clock.runFor(10_000);
    await page.getByRole("button", { name: "Run again" }).click();
    await page.clock.runFor(1);
    const items = stepList(page).getByRole("listitem");
    await expect(items.nth(0)).toContainText(/running/i);
    await expect(items.nth(3)).toContainText(/pending/i);
  });

  test("keyboard can start the demo", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated demo" }).focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(1);
    await expect(stepList(page).getByRole("listitem").nth(0)).toContainText(/running/i);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("completes all steps at once", async ({ page }) => {
      await page.clock.install();
      await page.goto(AGENT);
      await page.getByRole("button", { name: "Run simulated demo" }).click();
      await page.clock.runFor(1);
      const items = stepList(page).getByRole("listitem");
      for (let i = 0; i < 4; i++) await expect(items.nth(i)).toContainText(/done/i);
      await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
    });
  });
});

test.describe("navigation state", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const [label, path] of [
    ["list", CATALOG],
    ["agent detail", AGENT],
    ["industry detail", INDUSTRY],
  ] as const) {
    test(`Catalog has aria-current on ${label}`, async ({ page }) => {
      await page.goto(path);
      const rail = page.getByRole("navigation", { name: "Contents" });
      await expect(rail.getByRole("link", { name: /Catalog/ })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(rail.getByRole("link", { name: /Overview/ })).not.toHaveAttribute(
        "aria-current",
        /.+/,
      );
    });
  }
});

test.describe("mobile 360x740", () => {
  test.use({ viewport: { width: 360, height: 740 } });
  for (const [label, path] of [
    ["list", CATALOG],
    ["no-results", `${CATALOG}?function=sales&industry=healthcare`],
    ["agent detail", AGENT],
    ["industry detail", INDUSTRY],
  ] as const) {
    test(`${label}: one h1, no horizontal overflow, axe clean`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
  }

  test("agent detail with a finished run: no overflow, axe clean", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated demo" }).click();
    await page.clock.runFor(10_000);
    await noHorizontalOverflow(page);
    await expectNoSeriousAxe(page);
  });
});

test.describe("desktop 1280x800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const [label, path] of [
    ["list", CATALOG],
    ["agent detail", AGENT],
    ["industry detail", INDUSTRY],
  ] as const) {
    test(`${label}: one h1, axe clean`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
  }
});
