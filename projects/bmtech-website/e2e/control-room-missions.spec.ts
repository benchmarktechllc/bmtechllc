import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { caseStudies } from "../src/content";
import { test, expect } from "./fixtures";

const MISSIONS = "control-room/missions/";
const AGENT = "control-room/agents/lead-qualifier/";
const STUDY = "control-room/missions/advisory-proposal-drafting/";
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

test.describe("journey 2: run an agent, read a mission, check credibility", () => {
  test("agent -> run -> related mission -> log -> credentials", async ({ page }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    const nonGet: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && nonGet.push(r.method() + r.url()));
    await page.clock.install();
    await page.goto(AGENT);
    await page.getByRole("button", { name: "Run simulated agent" }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Related missions" })).toBeVisible();
    await page.getByRole("link", { name: "Faster proposals for an advisory firm" }).click();
    await expect(page).toHaveURL(
      new RegExp(`${prefix}/control-room/missions/advisory-proposal-drafting/?$`),
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Faster proposals/);
    await expect(page.locator("[data-illustrative]").first()).toBeVisible();
    await expect(page.getByText(/MSN-[0-9A-Z]{6}/).first()).toBeVisible();
    for (const phase of ["BRIEF", "APPROACH", "OUTCOME"])
      await expect(page.getByText(phase, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(caseStudies[3]!.challenge)).toBeVisible();
    await expect(page.getByText(caseStudies[3]!.outcome)).toBeVisible();

    await page
      .getByRole("link", { name: /credibility|credentials/i })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/intel/?#credibility$`));
    const cred = page.locator("#credibility");
    await expect(cred).toBeVisible();
    for (const t of [
      "Practitioner-led delivery",
      "Security-minded practices",
      "Responsible AI governance",
    ])
      await expect(cred.getByText(t)).toBeVisible();
    expect(await cred.locator("[data-illustrative]").count()).toBeGreaterThanOrEqual(3);
    expect(nonGet).toEqual([]);
  });

  test("agent without a case study has no Related missions section", async ({ page }) => {
    await page.goto("control-room/agents/candidate-screener/");
    await expect(page.getByRole("heading", { name: "Related missions" })).toHaveCount(0);
  });
});

test.describe("missions pages", () => {
  test("list: 4 missions with one illustrative label and a code each", async ({ page }) => {
    await page.goto(MISSIONS);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    for (const s of caseStudies)
      await expect(page.getByRole("link", { name: s.title })).toBeVisible();
    await expect(page.locator("main [data-illustrative]")).toHaveCount(4);
    await expect(page.locator("main img")).toHaveCount(0);
  });

  test("all 4 detail routes are prerendered with the study text", async ({ request }) => {
    for (const s of caseStudies) {
      const res = await request.get(`control-room/missions/${s.slug}/`);
      expect(res.status(), s.slug).toBe(200);
      const html = await res.text();
      expect(html).toContain(s.title);
      expect(html).toContain("Illustrative example");
    }
  });

  test("list prerendered without JS", async ({ request }) => {
    const html = await (await request.get(MISSIONS)).text();
    for (const s of caseStudies) expect(html).toContain(s.title);
  });

  test("unknown mission returns 404 with the Control Room 404", async ({ page }) => {
    const res = await page.goto("control-room/missions/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.getByRole("button").filter({ hasText: /Ctrl K|⌘K/ })).toBeVisible();
  });

  test("detail links back to related agents and nav marks Missions current", async ({ page }) => {
    await page.goto(STUDY);
    await expect(page.getByRole("link", { name: "Lead Qualifier" }).first()).toBeVisible();
    await expect(
      page.locator('a[aria-current="page"][href*="/control-room/missions"]'),
    ).toHaveCount(1);
    await expect(page.locator('a[aria-current="page"]')).toHaveCount(1);
  });
});

for (const [label, size] of [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport: size });
    for (const [name, path] of [
      ["list", MISSIONS],
      ["detail", STUDY],
    ] as const) {
      test(`${name}: one h1, no overflow, axe clean`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        await noHorizontalOverflow(page);
        await expectNoSeriousAxe(page);
      });
    }
  });
}
