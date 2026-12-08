import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { agents } from "../src/content";
import { test, expect } from "./fixtures";

const CATALOG = "control-room/agents/";
const AGENT = "control-room/agents/lead-qualifier/";
const FIRST_STEP = "Read the new enquiry";
const LAST_STEP = "Route it to the right seller";
const prefixOf = (name: string) => (name === "subpath" ? "/preview/e2e" : "");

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
const clear = (page: Page) => page.getByRole("button", { name: /clear|reset/i }).first();
const stepList = (page: Page) => page.getByRole("list").filter({ hasText: FIRST_STEP });
const runBtn = (page: Page) => page.getByRole("button", { name: "Run simulated agent" });
const runId = /RUN-[0-9A-Z]{6}/;

test.describe("catalog and filters (journey 1)", () => {
  test("home to agents, filter by function then industry (router.push), open an agent", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    const nonGet: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && nonGet.push(r.method() + r.url()));
    await page.goto("control-room/");
    await page
      .getByRole("link", { name: /agents/i })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/agents/?$`));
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
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/agents/lead-qualifier/?$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lead Qualifier/);
    expect(nonGet).toEqual([]);
  });

  test("all 12 agents are listed in the prerendered HTML", async ({ request }) => {
    const html = await (await request.get(CATALOG)).text();
    for (const a of agents) expect(html).toContain(a.name);
  });

  test("deep link sales + healthcare shows no-results; clear button focuses first select", async ({
    page,
  }) => {
    await page.goto(`${CATALOG}?function=sales&industry=healthcare`);
    await expect(fn(page)).toHaveValue("sales");
    await expect(ind(page)).toHaveValue("healthcare");
    await expect(page.getByText(/No agents match/)).toBeVisible();
    await expect(count(page)).toContainText("0 agents shown");
    await clear(page).click();
    await expect(page.locator("select").first()).toBeFocused();
    await expect(fn(page)).toHaveValue("");
    await expect(ind(page)).toHaveValue("");
    await expect(count(page)).toContainText("12 agents shown");
    await expect(page.getByText(/No agents match/)).toHaveCount(0);
    await expect(page).not.toHaveURL(/function=|industry=/);
  });

  test("clear via keyboard moves focus to the first select", async ({ page }) => {
    await page.goto(`${CATALOG}?function=sales&industry=healthcare`);
    await clear(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("select").first()).toBeFocused();
  });

  test("garbage params are ignored and never rendered raw", async ({ page }) => {
    await page.goto(`${CATALOG}?function=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&industry=nope`);
    await expect(count(page)).toContainText("12 agents shown");
    await expect(fn(page)).toHaveValue("");
    await expect(ind(page)).toHaveValue("");
    await expect(page.locator("main img")).toHaveCount(0);
    expect(await page.content()).not.toContain("onerror=alert");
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
  });

  test("filtering with the keyboard", async ({ page }) => {
    await page.goto(CATALOG);
    await fn(page).focus();
    await page.keyboard.press("ArrowDown");
    await expect(fn(page)).toHaveValue("sales");
    await expect(count(page)).toContainText("2 agents shown");
  });
});

test.describe("detail routes", () => {
  test("all 12 detail routes are prerendered", async ({ request }) => {
    expect(agents).toHaveLength(12);
    for (const a of agents) {
      const res = await request.get(`control-room/agents/${a.slug}/`);
      expect(res.status(), a.slug).toBe(200);
    }
  });

  test("unknown agent returns 404 with the Control Room 404", async ({ page }) => {
    const res = await page.goto("control-room/agents/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.getByRole("button").filter({ hasText: /Ctrl K|⌘K/ })).toBeVisible();
  });
});

test.describe("run console (journey 2, run step)", () => {
  test("steps progress on a fake clock; badge; live region announces only start and completion", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await expect(page.locator("[data-simulated]").first()).toBeVisible();
    const live = page.locator('[aria-live="polite"]');
    const items = stepList(page).getByRole("listitem");
    await expect(items).toHaveCount(4);
    await expect(items.nth(0)).toContainText(FIRST_STEP);
    await expect(stepList(page).getByText(/pending/i)).toHaveCount(4);

    await runBtn(page).click();
    await page.clock.runFor(1);
    await expect(items.nth(0)).toContainText(/running/i);
    await expect(items.nth(1)).toContainText(/pending/i);
    await expect(live.first()).toContainText(/start/i);
    await expect(live.first()).not.toContainText(FIRST_STEP);
    await expect(page.getByText("[00.000s]").first()).toBeVisible();

    await page.clock.runFor(1700);
    await expect(items.nth(0)).toContainText(/done/i);
    await expect(live.first()).not.toContainText(/step 2/i);
    await expect(live.first()).not.toContainText(/complete/i);

    await page.clock.runFor(10_000);
    for (let i = 0; i < 4; i++) await expect(items.nth(i)).toContainText(/done/i);
    await expect(items.nth(3)).toContainText(LAST_STEP);
    await expect(live.first()).toContainText(/complete/i);
    await expect(page.getByText(runId).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
    await expect(runBtn(page)).toHaveCount(0);
  });

  test("console log lines have cumulative timestamps and a start line with runId", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await runBtn(page).click();
    await page.clock.runFor(10_000);
    const text = await page.locator("main").innerText();
    expect(text).toMatch(/\[00\.000s\][^\n]*RUN-[0-9A-Z]{6}/);
    const stamps = [...text.matchAll(/\[(\d{2,}\.\d{3})s\]/g)].map((m) => Number(m[1]));
    expect(stamps.length).toBeGreaterThanOrEqual(5);
    expect([...stamps].sort((a, b) => a - b)).toEqual(stamps);
  });

  test("runId is stable across reload and across runs", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await runBtn(page).click();
    await page.clock.runFor(10_000);
    const id1 = (await page.getByText(runId).first().textContent())!.match(runId)![0];
    await page.getByRole("button", { name: "Run again" }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByText(id1).first()).toBeVisible();
    await page.reload();
    await runBtn(page).click();
    await page.clock.runFor(10_000);
    await expect(page.getByText(id1).first()).toBeVisible();
  });

  test("Run again restarts at pending", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await runBtn(page).click();
    await page.clock.runFor(10_000);
    await page.getByRole("button", { name: "Run again" }).click();
    await page.clock.runFor(1);
    const items = stepList(page).getByRole("listitem");
    await expect(items.nth(0)).toContainText(/running/i);
    await expect(items.nth(3)).toContainText(/pending/i);
  });

  test("keyboard can start the run", async ({ page }) => {
    await page.clock.install();
    await page.goto(AGENT);
    await runBtn(page).focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(1);
    await expect(stepList(page).getByRole("listitem").nth(0)).toContainText(/running/i);
  });

  test("run journey sends no non-GET request", async ({ page }) => {
    const nonGet: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && nonGet.push(r.method() + r.url()));
    await page.clock.install();
    await page.goto(AGENT);
    await runBtn(page).click();
    await page.clock.runFor(10_000);
    expect(nonGet).toEqual([]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("completes all steps at once", async ({ page }) => {
      await page.clock.install();
      await page.goto(AGENT);
      await runBtn(page).click();
      await page.clock.runFor(1);
      const items = stepList(page).getByRole("listitem");
      for (let i = 0; i < 4; i++) await expect(items.nth(i)).toContainText(/done/i);
      await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
      await expect(page.locator('[aria-live="polite"]').first()).toContainText(/complete/i);
    });
  });
});

for (const [name, size] of [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: size });
    for (const [label, path] of [
      ["list", CATALOG],
      ["no-results", `${CATALOG}?function=sales&industry=healthcare`],
      ["agent detail", AGENT],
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
      await runBtn(page).click();
      await page.clock.runFor(10_000);
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
  });
}
