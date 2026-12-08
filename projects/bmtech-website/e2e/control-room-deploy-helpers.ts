import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { agents, assessmentQuestions } from "../src/content";
import { scoreAssessment } from "../src/core/assessment";
import { GOALS } from "../src/core/flow";
import { referenceCode } from "../src/core/scheduler";
import { STORE_VERSION } from "../src/core/store";

/*
 * SELECTOR CONTRACT for /control-room/deploy/ (Slice 14). Same behaviour, store model, testids, labels and
 * field names as /blueprint/assess/ (see e2e/blueprint-assess*.spec.ts), with these Control Room differences:
 *   - route control-room/deploy/, one visible h1 "Deployment request", step h2 titles in TITLES (focused on step
 *     change; live-region announces "Step N of 6: <title>"), store keys bmtech:control-room:{step,roi,intake,answers,slot}.
 *   - Step testids are the FLOW_STEPS ids: step-roi, step-intake, step-assessment, step-result, step-schedule, step-confirmed.
 *   - Control labels and button names are in WORDING; they are deliberately unchanged from Blueprint (AMBIGUOUS:
 *     the brief did not specify new button text). Change them here in one place if the design differs.
 *   - Suggested agents link to <base>/control-room/agents/<slug>/.
 */

export const DEPLOY = "control-room/deploy/";
export const KEY = (n: string) => `bmtech:control-room:${n}`;
export const BP_ROI_KEY = "bmtech:blueprint:roi";
export const OTHER_KEY = "unrelated:key";

export const TITLES = {
  roi: "Impact",
  intake: "Brief",
  assessment: "Readiness scan",
  result: "Readiness report",
  schedule: "Deployment window",
  confirmed: "Deployment queued",
} as const;
export const STEP_ORDER = [
  "roi",
  "intake",
  "assessment",
  "result",
  "schedule",
  "confirmed",
] as const;
export const announcement = (s: keyof typeof TITLES) =>
  `Step ${STEP_ORDER.indexOf(s) + 1} of 6: ${TITLES[s]}`;

export const WORDING = {
  next: /^Continue/,
  toAssessment: "Continue to assessment",
  toResult: "See my result",
  edit: "Edit answers",
  back: /^Back/,
  book: /^Book/,
  confirm: "Confirm slot",
  clear: "Clear my data",
} as const;

export const INTAKE = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: "11-50",
  goal: GOALS[0],
} as const;
export const answerFor = (i: number) => (i * 3 + 1) % 4;
export const uniform = (n: number) => Object.fromEntries(assessmentQuestions.map((q) => [q.id, n]));
export const mixed = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, answerFor(i)]));

export function expectedFor(answers: Record<string, number>) {
  const r = scoreAssessment(assessmentQuestions, answers, agents);
  if (!r.ok) throw new Error("incomplete answers");
  return r.value;
}
export const step = (page: Page, s: string) => page.getByTestId(`step-${s}`);
export const sel = (page: Page, name: string) => page.getByLabel(name, { exact: true });
export const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
export const btn = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
export const radios = (page: Page) => step(page, "schedule").getByRole("radio");
export const clearBtn = (page: Page) => btn(page, WORDING.clear);

export async function openAt(page: Page, s = "roi", now?: Date) {
  if (now) await page.clock.setFixedTime(now);
  await page.goto(DEPLOY);
  await expect(step(page, s)).toBeVisible();
}

export async function fillIntake(page: Page) {
  await sel(page, "Industry").selectOption(INTAKE.industryId);
  await sel(page, "Function").selectOption(INTAKE.functionId);
  await sel(page, "Team size").selectOption(INTAKE.teamSize);
  await sel(page, "Goal").selectOption(INTAKE.goal);
}

export async function answer(page: Page, answers: Record<string, number>, only?: number[]) {
  for (const [i, q] of assessmentQuestions.entries()) {
    if (only && !only.includes(i)) continue;
    await page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answers[q.id]!).check();
  }
}

export async function toIntake(page: Page, now?: Date) {
  await openAt(page, "roi", now);
  await btn(page, WORDING.next).click();
  await expect(step(page, "intake")).toBeVisible();
}
export async function toAssessment(page: Page, now?: Date) {
  await toIntake(page, now);
  await fillIntake(page);
  await btn(page, WORDING.toAssessment).click();
  await expect(step(page, "assessment")).toBeVisible();
}
export async function toResult(page: Page, answers: Record<string, number>, now?: Date) {
  await toAssessment(page, now);
  await answer(page, answers);
  await btn(page, WORDING.toResult).click();
  await expect(step(page, "result")).toBeVisible();
}
export async function toSchedule(page: Page, now?: Date) {
  await toResult(page, mixed, now);
  await btn(page, WORDING.book).click();
  await expect(step(page, "schedule")).toBeVisible();
}

export async function expectNoSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

export async function noHorizontalOverflow(page: Page) {
  const o = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(o.sw).toBeLessThanOrEqual(o.iw);
}

/** Seed store entries once (a reload keeps what the page has written since). */
export const seed = (
  page: Page,
  entries: Record<string, unknown>,
  raw: Record<string, string> = {},
) =>
  page.addInitScript(
    ([e, r, v]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [k, d] of Object.entries(e as Record<string, unknown>)) {
        localStorage.setItem(k, JSON.stringify({ v, data: d }));
      }
      for (const [k, d] of Object.entries(r as Record<string, string>)) localStorage.setItem(k, d);
    },
    [entries, raw, STORE_VERSION] as const,
  );

export const doneState = (
  s: string,
  slotId: string | null,
  extra: Record<string, unknown> = {},
) => ({
  [KEY("step")]: s,
  [KEY("intake")]: INTAKE,
  [KEY("answers")]: mixed,
  [KEY("slot")]: slotId ? { slotId, referenceCode: referenceCode(slotId) } : null,
  ...extra,
});

/** Press Tab until `target` has focus, failing if not reached within `max` presses. */
export async function tabTo(page: Page, target: Locator, what: string, max = 80) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((e) => e === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`${what} not reachable by Tab within ${max} presses`);
}

export const sizes = [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const;
