import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { assessmentQuestions } from "../src/content";
import { GOALS } from "../src/core/flow";
import { generateSlots, referenceCode } from "../src/core/scheduler";
import { STORE_VERSION } from "../src/core/store";

/* Extra coverage for /blueprint/assess/: repeated Clear announcements, Clear from each step, persisted downgrade. */

const ASSESS = "blueprint/assess/";
const KEY = (n: string) => `bmtech:blueprint:${n}`;
const NOW = new Date("2027-03-03T09:00:00");
const SLOT = generateSlots(() => new Date(2027, 2, 3, 9, 0, 0)).find((s) => s.available)!;

test.use({ timezoneId: "UTC", viewport: { width: 1280, height: 800 } });

const INTAKE = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: "11-50",
  goal: GOALS[0],
} as const;
const full = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, i % 4]));
const lastQ = assessmentQuestions[assessmentQuestions.length - 1]!;
const partial = Object.fromEntries(Object.entries(full).filter(([k]) => k !== lastQ.id));

const step = (page: Page, s: string) => page.getByTestId(`step-${s}`);
const clearBtn = (page: Page) => page.getByRole("button", { name: "Clear my data" });

const seed = (page: Page, entries: Record<string, unknown>) =>
  page.addInitScript(
    ([e, v]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [k, d] of Object.entries(e as Record<string, unknown>)) {
        localStorage.setItem(k, JSON.stringify({ v, data: d }));
      }
    },
    [entries, STORE_VERSION] as const,
  );

async function open(page: Page, s: string) {
  await page.clock.setFixedTime(NOW);
  await page.goto(ASSESS);
  await expect(step(page, s)).toBeVisible();
}

test("a second Clear my data announces again", async ({ page }) => {
  await open(page, "roi");
  const live = page.getByTestId("live-region");
  await clearBtn(page).click();
  await expect(live).toContainText("Your data has been cleared.");
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="live-region"]')!;
    const w = window as unknown as { __cleared: number };
    w.__cleared = 0;
    new MutationObserver(() => {
      if (el.textContent === "Your data has been cleared.") w.__cleared++;
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await clearBtn(page).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __cleared: number }).__cleared))
    .toBeGreaterThan(0);
  await expect(live).toContainText("Your data has been cleared.");
});

for (const [name, state] of [
  ["intake", { [KEY("step")]: "intake", [KEY("intake")]: { ...INTAKE, goal: null } }],
  [
    "assessment",
    { [KEY("step")]: "assessment", [KEY("intake")]: INTAKE, [KEY("answers")]: partial },
  ],
  ["result", { [KEY("step")]: "result", [KEY("intake")]: INTAKE, [KEY("answers")]: full }],
] as const) {
  test(`Clear my data from ${name} returns to ROI with nothing left over`, async ({ page }) => {
    await seed(page, state);
    await open(page, name);
    await clearBtn(page).click();
    await expect(step(page, "roi")).toBeVisible();
    await expect(page.getByTestId("live-region")).toContainText("Your data has been cleared.");
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    await step(page, "roi")
      .getByRole("button", { name: /^Continue/ })
      .click();
    await expect(step(page, "intake")).toBeVisible();
    await expect(page.getByTestId("intake-error")).toHaveCount(0);
    for (const l of ["Industry", "Function", "Team size", "Goal"]) {
      await expect(page.getByLabel(l, { exact: true })).toHaveValue("");
    }
  });
}

test("persisted downgrade: reload then finishing the data does not land past the next step", async ({
  page,
}) => {
  await seed(page, {
    [KEY("step")]: "confirmed",
    [KEY("intake")]: INTAKE,
    [KEY("answers")]: partial,
    [KEY("slot")]: { slotId: SLOT.id, referenceCode: referenceCode(SLOT.id) },
  });
  await open(page, "assessment");
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), KEY("step")))
    .toContain('"assessment"');
  await page.reload();
  await expect(step(page, "assessment")).toBeVisible();
  await page.getByTestId(`q-${lastQ.id}`).getByRole("radio").nth(full[lastQ.id]!).check();
  await page.getByRole("button", { name: "See my result" }).click();
  await expect(step(page, "result")).toBeVisible();
  await expect(step(page, "confirmed")).toHaveCount(0);
  await expect(page.getByTestId("live-region")).toContainText("Result");
});

test("assessment and intake errors update live as fields are fixed", async ({ page }) => {
  await seed(page, { [KEY("step")]: "intake" });
  await open(page, "intake");
  await page.getByRole("button", { name: "Continue to assessment" }).click();
  const err = page.getByTestId("intake-error");
  await expect(err).toContainText("Industry");
  await page.getByLabel("Industry", { exact: true }).selectOption(INTAKE.industryId);
  await expect(err).not.toContainText("Industry");
  await expect(page.getByLabel("Industry", { exact: true })).not.toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Function", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});
