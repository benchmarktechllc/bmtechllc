import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { articles, methodSteps } from "../src/content";
import { test, expect } from "./fixtures";

const INTEL = "control-room/intel/";
const ARTICLE = "control-room/intel/guardrails-that-help/";
const PROTOCOL = "control-room/protocol/";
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

const search = (page: Page) => page.getByLabel("Search intel", { exact: true });
const tag = (page: Page) => page.getByLabel("Tag", { exact: true });
const count = (page: Page) =>
  page.locator('[aria-live="polite"]').filter({ hasText: /articles? shown/ });
const articleLinks = (page: Page) =>
  page.locator("main").getByRole("link", {
    name: /^(Start small|Keeping people|Is your data|Integrating with|Guardrails that|Measuring a)/,
  });

test.describe("journey 5: protocol then intel", () => {
  test("protocol reads all 5 stages by keyboard, then Intel link, search and tag by keyboard", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto(PROTOCOL);
    const tabs = page.getByRole("tablist", { name: "Protocol pipeline" }).getByRole("tab");
    await tabs.nth(0).focus();
    for (let i = 0; i < 5; i++) {
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toContainText(methodSteps[i]!.summary);
      if (i < 4) await page.keyboard.press("ArrowRight");
    }
    await page.getByRole("link", { name: "Intel" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/intel/?$`));
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(count(page)).toContainText("6 articles shown");
    await expect(articleLinks(page)).toHaveCount(6);

    await search(page).focus();
    await page.keyboard.type("pilot");
    await expect(page).toHaveURL(/[?&]q=pilot/);
    await expect(count(page)).not.toContainText("6 articles shown");
    await expect(page.getByRole("link", { name: "Measuring a pilot" })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(tag(page)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(tag(page)).not.toHaveValue("");
    await expect(page).toHaveURL(/[?&]tag=/);
    await expect(page).toHaveURL(/[?&]q=pilot/);

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Reset filters" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(search(page)).toHaveValue("");
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
    await expect(page).not.toHaveURL(/[?&](q|tag)=/);
  });

  test("tag filter keeps content order", async ({ page }) => {
    await page.goto(INTEL);
    await tag(page).selectOption("governance");
    await expect(count(page)).toContainText("2 articles shown");
    await expect(articleLinks(page)).toHaveText([
      /Keeping people in the loop/,
      /Guardrails that help/,
    ]);
  });
});

test.describe("no results, invalid and deep-linked state", () => {
  test("no-results message; Clear restores 6 and focuses search", async ({ page }) => {
    await page.goto(`${INTEL}?tag=governance`);
    await search(page).fill("zzzqx");
    await expect(page).toHaveURL(/q=zzzqx/);
    await expect(page.getByText('No articles match "zzzqx" in Governance')).toBeVisible();
    await expect(count(page)).toContainText("0 articles shown");
    await page.getByRole("button", { name: "Clear search and show all articles" }).click();
    await expect(search(page)).toBeFocused();
    await expect(search(page)).toHaveValue("");
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
    await expect(page.getByText(/No articles match/)).toHaveCount(0);
    await expect(page).not.toHaveURL(/[?&](q|tag)=/);
  });

  test("garbage tag ignored, never rendered raw", async ({ page }) => {
    await page.goto(`${INTEL}?tag=zzz`);
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
    await expect(page.getByText("zzz")).toHaveCount(0);
  });

  test("XSS query is escaped, not injected", async ({ page }) => {
    let dialogs = 0;
    page.on("dialog", (d) => {
      dialogs += 1;
      void d.dismiss();
    });
    await page.goto(`${INTEL}?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E`);
    await expect(count(page)).toContainText("0 articles shown");
    await expect(page.locator("main img")).toHaveCount(0);
    await expect(page.locator("img[src='x'], [onerror]")).toHaveCount(0);
    expect(await page.content()).not.toContain("<img src=x");
    // the query is shown as literal text in the no-results message
    await expect(page.getByText(/No articles match "<img src=x/)).toBeVisible();
    expect(dialogs).toBe(0);
  });

  test("deep links ?tag= and ?q= apply after hydration", async ({ page }) => {
    await page.goto(`${INTEL}?tag=governance`);
    await expect(tag(page)).toHaveValue("governance");
    await expect(count(page)).toContainText("2 articles shown");
    await page.goto(`${INTEL}?q=guardrails`);
    await expect(search(page)).toHaveValue("guardrails");
    await expect(page.getByRole("link", { name: "Guardrails that help" })).toBeVisible();
  });

  test("typing uses replace (one history entry), tags use push; Back restores tag", async ({
    page,
  }) => {
    await page.goto(INTEL);
    const before = await page.evaluate(() => history.length);
    await search(page).fill("pilot");
    await expect(page).toHaveURL(/q=pilot/);
    expect(await page.evaluate(() => history.length)).toBe(before);
    await search(page).fill("");
    await expect(page).not.toHaveURL(/q=/);
    await tag(page).selectOption("governance");
    await expect(page).toHaveURL(/tag=governance/);
    await tag(page).selectOption("data");
    await expect(page).toHaveURL(/tag=data/);
    await page.goBack();
    await expect(tag(page)).toHaveValue("governance");
    await page.goBack();
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
  });

  test("prerendered HTML lists all articles without JS", async ({ request }) => {
    const html = await (await request.get(INTEL)).text();
    for (const a of articles) expect(html).toContain(a.title);
  });
});

test.describe("credibility section", () => {
  test("#credibility has 3 credentials, each labelled Illustrative", async ({ page }) => {
    await page.goto(`${INTEL}#credibility`);
    const cred = page.locator("#credibility");
    await expect(cred).toBeVisible();
    for (const t of [
      "Practitioner-led delivery",
      "Security-minded practices",
      "Responsible AI governance",
    ])
      await expect(cred.getByText(t)).toBeVisible();
    await expect(cred.locator("[data-illustrative]")).toHaveCount(3);
    await expect(cred.locator("img")).toHaveCount(0);
  });
});

test.describe("article pages", () => {
  test("all 6 detail routes prerendered; unknown slug shows the CR 404", async ({
    page,
    request,
  }) => {
    for (const a of articles) {
      const res = await request.get(`control-room/intel/${a.slug}/`);
      expect(res.status(), a.slug).toBe(200);
    }
    const res = await page.goto("control-room/intel/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.getByRole("button").filter({ hasText: /Ctrl K|⌘K/ })).toBeVisible();
  });

  test("detail is labelled, and tag links filter the list", async ({ page }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto(ARTICLE);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Guardrails that help/);
    expect(await page.locator("[data-illustrative]").count()).toBeGreaterThanOrEqual(1);
    await page.getByRole("link", { name: "Governance" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/intel/?\\?tag=governance$`));
    await expect(tag(page)).toHaveValue("governance");
    await expect(count(page)).toContainText("2 articles shown");
  });

  test("list shows one illustrative label per article shown", async ({ page }) => {
    await page.goto(INTEL);
    await expect(page.locator("main [data-illustrative]")).toHaveCount(6 + 3); // 6 articles + 3 credentials
    await tag(page).selectOption("governance");
    await expect(count(page)).toContainText("2 articles shown");
    await expect(page.locator("main [data-illustrative]")).toHaveCount(2 + 3);
  });

  test("nav marks Intel current on list and detail", async ({ page }) => {
    for (const path of [INTEL, ARTICLE]) {
      await page.goto(path);
      await expect(page.locator('a[aria-current="page"]')).toHaveCount(1);
      await expect(page.locator('a[aria-current="page"][href*="/control-room/intel"]')).toHaveCount(
        1,
      );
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
      ["list", INTEL],
      ["no-results", `${INTEL}?q=zzzqx`],
      ["article", ARTICLE],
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
