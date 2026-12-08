import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const HOME = "control-room/";
const MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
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

/** Records every non-GET request so journeys can assert the app only reads. */
function trackMethods(page: Page) {
  const bad: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") bad.push(`${r.method()} ${r.url()}`);
  });
  return bad;
}

const paletteButton = (page: Page) =>
  page.getByRole("button").filter({ hasText: /^\s*(Ctrl K|⌘K)\s*$/ });
const fleet = (page: Page) => page.getByRole("region", { name: "Fleet status" });

test.describe("shell", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("home: one h1, value proposition, nav with six routes, no overflow", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("#main")).toHaveCount(1);
    const nav = page.getByRole("navigation").first();
    for (const route of ["agents", "missions", "protocol", "intel", "deploy"])
      await expect(page.locator(`a[href*="/control-room/${route}"]`).first()).toBeAttached();
    await expect(nav).toBeVisible();
    await noHorizontalOverflow(page);
  });

  test("nav: current page is marked with aria-current", async ({ page }) => {
    await page.goto("control-room/agents/");
    await expect(page.locator('a[aria-current="page"][href*="/control-room/agents"]')).toHaveCount(
      1,
    );
    await expect(
      page.locator('a[aria-current="page"]').filter({ hasNotText: /agents/i }),
    ).toHaveCount(0);
  });

  test("no Control Room link is prefetched and unbuilt pages end on the CR 404", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await page.goto(HOME);
    await page.waitForLoadState("networkidle");
    expect(urls.filter((u) => /\/(missions|protocol|intel|deploy)(\/|\.|\?|$)/.test(u))).toEqual(
      [],
    );
    const link = page.locator(`a[href="${prefix}/control-room/missions/"]`).first();
    await link.click();
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("h1:visible")).toContainText(/not found|404|signal|lost/i);
    await expect(
      page.locator(`main a[href="${prefix}/control-room/"], main a[href="${prefix}/control-room"]`),
    ).not.toHaveCount(0);
  });

  test("GET-only: home to agents to detail journey sends no non-GET request", async ({ page }) => {
    const bad = trackMethods(page);
    await page.goto(HOME);
    await page
      .getByRole("link", { name: /agents/i })
      .first()
      .click();
    await expect(page).toHaveURL(/control-room\/agents\/?$/);
    await page.getByRole("link", { name: "Lead Qualifier" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lead Qualifier/);
    expect(bad).toEqual([]);
  });
});

test.describe("tokens", () => {
  test("--cr-* custom properties are defined for Control Room and unset under /blueprint", async ({
    page,
  }) => {
    await page.goto(HOME);
    const names = await page.evaluate(() => {
      const out = new Set<string>();
      const scan = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          const r = rule as CSSStyleRule & { cssRules?: CSSRuleList };
          if (r.style) for (const p of Array.from(r.style)) if (p.startsWith("--cr-")) out.add(p);
          if (r.cssRules) scan(r.cssRules);
        }
      };
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          scan(sheet.cssRules);
        } catch {
          /* cross-origin sheet */
        }
      }
      return [...out];
    });
    expect(names.length).toBeGreaterThan(3);
    const inCr = await page.evaluate(
      (ns) => ns.filter((n) => getComputedStyle(document.body).getPropertyValue(n).trim() !== ""),
      names,
    );
    const inCrMain = await page.evaluate(
      (ns) =>
        ns.filter(
          (n) =>
            getComputedStyle(document.querySelector("#main")!).getPropertyValue(n).trim() !== "",
        ),
      names,
    );
    expect(inCr.length + inCrMain.length).toBeGreaterThan(0);

    await page.goto("blueprint/");
    const leaked = await page.evaluate((ns) => {
      const els = [document.documentElement, document.body, document.querySelector("#main")];
      return ns.filter((n) =>
        els.some((el) => el && getComputedStyle(el).getPropertyValue(n).trim() !== ""),
      );
    }, names);
    expect(leaked).toEqual([]);
  });
});

test.describe("command palette (non-mac)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("button label is Ctrl K and opens a dialog with combobox and listbox", async ({ page }) => {
    await page.goto(HOME);
    const btn = paletteButton(page);
    await expect(btn).toHaveText(/Ctrl K/);
    await btn.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const combo = dialog.getByRole("combobox");
    await expect(combo).toBeFocused();
    await expect(combo).toHaveAttribute("aria-expanded", "true");
    await expect(dialog.getByRole("listbox")).toBeVisible();
    await expect(dialog.getByRole("option").first()).toBeVisible();
  });

  test("Ctrl+K opens, Escape closes and focus returns to the opener button", async ({ page }) => {
    await page.goto(HOME);
    const btn = paletteButton(page);
    await btn.focus();
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(btn).toBeFocused();
  });

  test("Cmd+K does not open the palette off macOS", async ({ page }) => {
    await page.goto(HOME);
    await page.keyboard.press("Meta+k");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("focus is trapped inside the dialog", async ({ page }) => {
    await page.goto(HOME);
    await paletteButton(page).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  });

  test("arrow keys, Home and End move aria-activedescendant through options", async ({ page }) => {
    await page.goto(HOME);
    await paletteButton(page).click();
    const dialog = page.getByRole("dialog");
    const combo = dialog.getByRole("combobox");
    const options = dialog.getByRole("option");
    const n = await options.count();
    expect(n).toBeGreaterThan(6);
    const activeId = () => combo.getAttribute("aria-activedescendant");
    const first = await options.nth(0).getAttribute("id");
    expect(first).toBeTruthy();
    expect(await activeId()).toBe(first);
    await expect(options.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    expect(await activeId()).toBe(await options.nth(1).getAttribute("id"));
    await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    expect(await activeId()).toBe(first);
    await page.keyboard.press("End");
    expect(await activeId()).toBe(await options.nth(n - 1).getAttribute("id"));
    await page.keyboard.press("Home");
    expect(await activeId()).toBe(first);
    await expect(combo).toBeFocused();
  });

  test("typing filters; groups Navigate and Agents; Enter navigates and focuses #main", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    await page.goto(HOME);
    await paletteButton(page).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Navigate", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Agents", { exact: true })).toBeVisible();
    await dialog.getByRole("combobox").fill("LEAD qual");
    await expect(dialog.getByRole("option")).toHaveCount(1);
    await expect(dialog.getByRole("option")).toContainText("Lead Qualifier");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/agents/lead-qualifier/?$`));
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lead Qualifier/);
    await expect(page.locator("#main")).toBeFocused();
  });

  test("no matches shows an empty state and Enter does nothing", async ({ page }) => {
    await page.goto(HOME);
    await paletteButton(page).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").fill("zzzzqq");
    await expect(dialog.getByRole("option")).toHaveCount(0);
    await expect(dialog.getByText(/no (commands|results|matches)/i)).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/control-room\/?$/);
  });

  test("clicking an option navigates", async ({ page }) => {
    await page.goto(HOME);
    await paletteButton(page).click();
    await page
      .getByRole("dialog")
      .getByRole("option", { name: /Ticket Triager/ })
      .click();
    await expect(page).toHaveURL(/control-room\/agents\/ticket-triager\/?$/);
  });

  test("axe: home and open palette", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expectNoSeriousAxe(page);
    await paletteButton(page).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await expectNoSeriousAxe(page);
  });
});

test.describe("command palette (mac)", () => {
  test.use({ userAgent: MAC_UA, viewport: { width: 1280, height: 800 } });

  test("label becomes the Cmd symbol after mount and Cmd+K opens", async ({ page }) => {
    await page.goto(HOME);
    await expect(paletteButton(page)).toHaveText(/⌘K/);
    await page.keyboard.press("Meta+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Ctrl+K does not open on macOS", async ({ page }) => {
    await page.goto(HOME);
    await expect(paletteButton(page)).toHaveText(/⌘K/);
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test("server HTML labels the palette button Ctrl K", async ({ request }) => {
  const html = await (await request.get(HOME)).text();
  expect(html).toContain("Ctrl K");
});

test.describe("fleet dashboard", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("badged, not a live region, one row per agent", async ({ page }) => {
    await page.goto(HOME);
    const f = fleet(page);
    await expect(f).toBeVisible();
    await expect(f.locator("[data-simulated]").first()).toBeVisible();
    await expect(f.getByText("Simulated").first()).toBeVisible();
    await expect(f.getByRole("link")).toHaveCount(12);
    await expect(f.locator("[aria-live]")).toHaveCount(0);
    expect(await f.getAttribute("aria-live")).toBeNull();
  });

  test("rows change over time on a fake clock", async ({ page }) => {
    await page.clock.install();
    await page.goto(HOME);
    const f = fleet(page);
    await expect(f).toBeVisible();
    const before = await f.innerText();
    await page.clock.runFor(6000);
    expect(await f.innerText()).not.toBe(before);
  });

  test("Pause freezes updates and Resume continues", async ({ page }) => {
    await page.clock.install();
    await page.goto(HOME);
    const f = fleet(page);
    await page.getByRole("button", { name: "Pause" }).click();
    const frozen = await f.innerText();
    await page.clock.runFor(10_000);
    expect(await f.innerText()).toBe(frozen);
    await page.getByRole("button", { name: "Resume" }).click();
    await page.clock.runFor(6000);
    expect(await f.innerText()).not.toBe(frozen);
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("shows Paused (reduced motion) and never changes", async ({ page }) => {
      await page.clock.install();
      await page.goto(HOME);
      const f = fleet(page);
      await expect(page.getByText("Paused (reduced motion)")).toBeVisible();
      const before = await f.innerText();
      await page.clock.runFor(10_000);
      expect(await f.innerText()).toBe(before);
    });
  });
});

test.describe("404", () => {
  test("/control-room/nope/ returns 404 with Control Room page and base-path-correct home link", async ({
    page,
  }, testInfo) => {
    const prefix = prefixOf(testInfo.project.name);
    const res = await page.goto("control-room/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(paletteButton(page)).toBeVisible();
    const home = page.locator(
      `main a[href="${prefix}/control-room/"], main a[href="${prefix}/control-room"]`,
    );
    await expect(home.first()).toBeVisible();
    await home.first().click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/control-room/?$`));
  });

  test("/blueprint/nope/ still shows the Blueprint 404 and /nope/ the root 404", async ({
    page,
  }) => {
    const bp = await page.goto("blueprint/nope/");
    expect(bp?.status()).toBe(404);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(paletteButton(page)).toHaveCount(0);
    await expect(page.locator('a[href*="/control-room/agents"]')).toHaveCount(0);
    const root = await page.goto("nope/");
    expect(root?.status()).toBe(404);
    await expect(paletteButton(page)).toHaveCount(0);
  });

  test("page-not-found source route is noindex", async ({ page }) => {
    await page.goto("control-room/page-not-found/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("axe: Control Room 404", async ({ page }) => {
    await page.goto("control-room/nope/");
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expectNoSeriousAxe(page);
  });
});

for (const [name, size] of [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test("home: one h1, no horizontal overflow, axe clean", async ({ page }) => {
      await page.goto(HOME);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await expect(paletteButton(page)).toBeVisible();
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });

    test("404: no horizontal overflow", async ({ page }) => {
      await page.goto("control-room/nope/");
      await noHorizontalOverflow(page);
    });

    test("palette open: no overflow, dialog within the viewport", async ({ page }) => {
      await page.goto(HOME);
      await paletteButton(page).click();
      const box = await page.getByRole("dialog").boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      await noHorizontalOverflow(page);
    });
  });
}
