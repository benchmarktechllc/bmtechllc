import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const METHOD = "blueprint/method/";
const INSIGHTS = "blueprint/insights/";
const ARTICLE = "blueprint/insights/guardrails-that-help/";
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

const search = (page: Page) => page.getByLabel("Search insights", { exact: true });
const tag = (page: Page) => page.getByLabel("Tag", { exact: true });
const count = (page: Page) =>
  page.locator('[aria-live="polite"]').filter({ hasText: /articles? shown/ });
const articleLinks = (page: Page) =>
  page.locator("main").getByRole("link", {
    name: /^(Start small|Keeping people|Is your data|Integrating with|Guardrails that|Measuring a)/,
  });

test.describe("journey 5: method then insights", () => {
  test("method -> Insights link -> keyboard search and tag select", async ({ page }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto(METHOD);
    await page.getByRole("link", { name: "Insights" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/insights/?$`));
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(count(page)).toContainText("6 articles shown");
    await expect(articleLinks(page)).toHaveCount(6);
    await expect(articleLinks(page).first()).toContainText("Start small with agents");

    await search(page).focus();
    await page.keyboard.type("pilot");
    await expect(page).toHaveURL(/[?&]q=pilot/); // debounced replace; wait on the URL, not a timer
    await expect(count(page)).toContainText(/\d+ articles? shown/);
    await expect(count(page)).not.toContainText("6 articles shown");
    await expect(page.getByRole("link", { name: "Measuring a pilot" })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(tag(page)).toBeFocused();
    await page.keyboard.press("ArrowDown"); // first real option after "All"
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
    await page.goto(INSIGHTS);
    await tag(page).selectOption("governance");
    await expect(count(page)).toContainText("2 articles shown");
    await expect(page).toHaveURL(/tag=governance/);
    await expect(articleLinks(page)).toHaveText([
      /Keeping people in the loop/,
      /Guardrails that help/,
    ]);
  });
});

test.describe("no results, invalid and deep-linked state", () => {
  test("no-results message; Clear restores 6 articles and focuses search", async ({ page }) => {
    await page.goto(`${INSIGHTS}?tag=governance`);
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

  test("Clear works from the keyboard", async ({ page }) => {
    await page.goto(`${INSIGHTS}?q=zzzqx`);
    const clear = page.getByRole("button", { name: "Clear search and show all articles" });
    await clear.focus();
    await page.keyboard.press("Enter");
    await expect(search(page)).toBeFocused();
    await expect(count(page)).toContainText("6 articles shown");
  });

  test("invalid tag is ignored and never rendered raw", async ({ page }) => {
    await page.goto(`${INSIGHTS}?tag=zzz`);
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
    await expect(page.getByText("zzz")).toHaveCount(0);
    let dialogs = 0;
    page.on("dialog", (d) => {
      dialogs += 1;
      void d.dismiss();
    });
    await page.goto(`${INSIGHTS}?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E`);
    await expect(page.locator("main img")).toHaveCount(0);
    await expect(page.locator("img[src='x'], [onerror]")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("onerror=alert");
    expect(dialogs).toBe(0);
    await expect(count(page)).toContainText("0 articles shown");
  });

  test("deep link ?tag=governance filters after hydration", async ({ page }) => {
    await page.goto(`${INSIGHTS}?tag=governance`);
    await expect(tag(page)).toHaveValue("governance");
    await expect(count(page)).toContainText("2 articles shown");
  });

  test("deep link ?q= prefills search", async ({ page }) => {
    await page.goto(`${INSIGHTS}?q=guardrails`);
    await expect(search(page)).toHaveValue("guardrails");
    await expect(page.getByRole("link", { name: "Guardrails that help" })).toBeVisible();
  });

  test("Back restores the previous tag", async ({ page }) => {
    await page.goto(INSIGHTS);
    await tag(page).selectOption("governance");
    await expect(page).toHaveURL(/tag=governance/);
    await tag(page).selectOption("data");
    await expect(page).toHaveURL(/tag=data/);
    await expect(count(page)).toContainText("2 articles shown");
    await page.goBack();
    await expect(tag(page)).toHaveValue("governance");
    await expect(page).toHaveURL(/tag=governance/);
    await page.goBack();
    await expect(tag(page)).toHaveValue("");
    await expect(count(page)).toContainText("6 articles shown");
  });

  test("prerendered HTML lists all articles without JS", async ({ request }) => {
    const html = await (await request.get(INSIGHTS)).text();
    for (const t of ["Start small with agents", "Guardrails that help", "Measuring a pilot"])
      expect(html).toContain(t);
  });
});

test.describe("article pages", () => {
  test("detail is prerendered, labelled, and tag links filter the list", async ({
    page,
    request,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    expect((await request.get(ARTICLE)).status()).toBe(200);
    await page.goto(ARTICLE);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Guardrails that help/);
    expect(await page.locator("[data-illustrative]").count()).toBeGreaterThanOrEqual(1);
    await page.getByRole("link", { name: "Governance" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/blueprint/insights/?\\?tag=governance$`));
    await expect(tag(page)).toHaveValue("governance");
    await expect(count(page)).toContainText("2 articles shown");
  });

  test("list shows one illustrative label per article shown", async ({ page }) => {
    await page.goto(INSIGHTS);
    await expect(page.locator("[data-illustrative]")).toHaveCount(6);
    await tag(page).selectOption("governance");
    await expect(count(page)).toContainText("2 articles shown");
    await expect(page.locator("[data-illustrative]")).toHaveCount(2);
  });

  test("nav marks Insights current on list and detail (desktop)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const path of [INSIGHTS, ARTICLE]) {
      await page.goto(path);
      const rail = page.getByRole("navigation", { name: "Contents" });
      await expect(rail.getByRole("link", { name: /Insights/ })).toHaveAttribute(
        "aria-current",
        "page",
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
      ["list", INSIGHTS],
      ["no-results", `${INSIGHTS}?q=zzzqx`],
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
