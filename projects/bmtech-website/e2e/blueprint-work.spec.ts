import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const METHOD = "blueprint/method/";
const WORK = "blueprint/work/";
const CASE = "blueprint/work/calmer-support-queue/";
const AGENT = "blueprint/catalog/agents/ticket-triager/";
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

test.describe("journey 2: run an agent, read a case study, check credibility", () => {
  test("agent detail -> run demo -> related case study -> credibility", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated demo" }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Related case studies" })).toBeVisible();
    await page.getByRole("link", { name: "A calmer support queue" }).click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/work/calmer-support-queue/?$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/A calmer support queue/);
    await expect(page.locator("[data-illustrative]").first()).toBeVisible();

    await page
      .getByRole("link", { name: /credibility/i })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/work/?#credibility$`));
    const cred = page.locator("#credibility");
    await expect(cred).toBeVisible();
    for (const t of [
      "Practitioner-led delivery",
      "Security-minded practices",
      "Responsible AI governance",
    ])
      await expect(cred.getByText(t)).toBeVisible();
    expect(await cred.locator("[data-illustrative]").count()).toBeGreaterThanOrEqual(3);
    await expect(cred.getByText(/technical authority/i).first()).toBeVisible();
  });

  test("agent without a case study shows no Related case studies section", async ({ page }) => {
    await page.goto("blueprint/catalog/agents/candidate-screener/");
    await expect(page.getByRole("heading", { name: "Related case studies" })).toHaveCount(0);
  });
});

test.describe("work pages", () => {
  test("work list: 4 case study cards, 3 credentials, 7 illustrative labels", async ({ page }) => {
    await page.goto(WORK);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    for (const t of [
      "A calmer support queue",
      "Invoice matching at a plant",
      "Scheduling for a care team",
      "Faster proposals for an advisory firm",
    ])
      await expect(page.getByRole("link", { name: t })).toBeVisible();
    await expect(page.locator("#credibility")).toBeVisible();
    await expect(page.locator("[data-illustrative]")).toHaveCount(7);
    await expect(page.locator("[data-illustrative]").first()).toHaveText("Illustrative example");
  });

  test("case study detail shows the story, labels and no images", async ({ page }) => {
    await page.goto(CASE);
    await expect(page.locator("[data-illustrative]").first()).toBeVisible();
    await expect(page.getByText(/Requests arrived in one shared inbox/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Ticket Triager" })).toBeVisible();
    await expect(page.locator("main img")).toHaveCount(0);
  });

  test("method shows 5 steps in order", async ({ page }) => {
    await page.goto(METHOD);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    const list = page.getByRole("list", { name: "Method steps" });
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(5);
    const names = ["Discover", "Assess", "Design", "Pilot", "Scale"];
    for (let i = 0; i < 5; i++) await expect(items.nth(i)).toContainText(names[i]!);
  });

  test("prerendered HTML contains case studies and method steps without JS", async ({
    request,
  }) => {
    const w = await (await request.get(WORK)).text();
    expect(w).toContain("A calmer support queue");
    expect(w).toContain("Illustrative example");
    const m = await (await request.get(METHOD)).text();
    for (const n of ["Discover", "Assess", "Design", "Pilot", "Scale"]) expect(m).toContain(n);
  });

  test("unknown slugs give the Blueprint 404", async ({ page }) => {
    for (const p of ["blueprint/work/nope/", "blueprint/insights/nope/"]) {
      const res = await page.goto(p);
      expect(res?.status()).toBe(404);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    }
  });

  test("nav marks Method and Work current on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const [path, name] of [
      [METHOD, /Method/],
      [WORK, /Work/],
      [CASE, /Work/],
    ] as const) {
      await page.goto(path);
      const rail = page.getByRole("navigation", { name: "Contents" });
      await expect(rail.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    }
  });
});

for (const [label, size] of [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport: size });
    for (const [name, path] of [
      ["method", METHOD],
      ["work", WORK],
      ["case study", CASE],
    ] as const) {
      test(`${name}: one h1, no overflow, axe clean`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        await noHorizontalOverflow(page);
        await expectNoSeriousAxe(page);
      });
    }
    test("agent detail with related case studies: no overflow, axe clean", async ({ page }) => {
      await page.goto(AGENT);
      await expect(page.getByRole("heading", { name: "Related case studies" })).toBeVisible();
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });
  });
}
