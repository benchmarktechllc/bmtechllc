import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { agents, assessmentQuestions, dimensionRecommendations } from "../src/content";
import { GOALS } from "../src/core/flow";
import { STORE_VERSION } from "../src/core/store";
import { DIMENSIONS, scoreAssessment } from "../src/core/assessment";
import { generateSlots, referenceCode } from "../src/core/scheduler";

/*
 * SELECTOR CONTRACT for src/app/dev/harness/page.harness.tsx (frontend-dev: implement exactly this).
 *
 * Route: <base>/dev/harness/ (built only when BMTECH_HARNESS=1). Exactly one visible h1.
 * Wrapper: [data-harness="bmtech-flow-harness"]. Store prefix "harness-", concept "blueprint".
 * Only the CURRENT step is rendered; its container is data-testid="step-<step>" where <step> is
 * roi | intake | assessment | result | schedule | confirmed. Numbers use toLocaleString("en-US").
 *
 * roi      inputs by label (getByLabel, exact): "People", "Hours per week", "Hourly cost",
 *          "Automation share (%)", "Implementation cost", "Monthly run cost" (text inputs; values
 *          parsed with parseRoiField). Invalid field: aria-invalid="true" and the core error text in
 *          data-testid="error-<field>" (field = people|hoursPerWeek|hourlyCost|automationShare|
 *          implementationCost|monthlyRunCost). While any field is invalid, data-testid="roi-results"
 *          is not rendered. When valid: roi-results contains data-testid="roi-formula" (the formula in
 *          words, mentions 52) and "roi-<key>" for key in annualHoursSaved, annualSavings,
 *          annualRunCost, netAnnualBenefit (integers with thousands separators, e.g. "1,248").
 *          Button name "Continue to intake".
 * intake   native <select> by label "Industry" (option value = industry id), "Function" (value =
 *          function id), "Team size" (value = "1-10"|"11-50"|"51-200"|"200+"), "Goal" (value = the
 *          GOALS entry). Each has an empty first option. Button "Continue to assessment". If
 *          validateIntake fails the step stays and data-testid="intake-error" lists the missing
 *          field keys (industryId, functionId, teamSize, goal).
 * assessment  per question a <fieldset data-testid="q-<questionId>"> with a legend (the prompt) and
 *          4 radios in option order (radio index i == answer value i). Button "See my result". If
 *          any are unanswered the step stays and data-testid="assessment-error" is shown.
 * result   data-testid="result-score" (text contains the integer score), "result-band" (band name),
 *          "dimension-<dimensionId>" (x5), "recommendation-<dimensionId>" (only for the two lowest
 *          dimensions; contains dimensionRecommendations text), "suggested-agent-<agentId>"
 *          (suggestedAgentIds), and at least one [data-simulated] badge inside the step.
 *          Button "Book a call".
 * schedule one <button data-testid="slot-<slotId>"> per generated slot (30). Unavailable slots have
 *          the disabled attribute. The picked slot has aria-pressed="true" (others "false").
 *          Button "Confirm booking" (disabled until a slot is picked).
 * confirmed data-testid="reference-code" with the SIM- code, data-testid="confirmed-slot" containing
 *          the slot id's date (YYYY-MM-DD) and time (HH:MM).
 * global   button "Clear my data" always visible: calls clearAll(), returns to step-roi with
 *          defaults and writes "Your data has been cleared." into
 *          <div data-testid="live-region" role="status" aria-live="polite"> (always in the DOM).
 *          Persistence: step, roi, intake, answers, slot restored after reload (slot via restoreSlot).
 */

const HARNESS = "dev/harness/";
const NOW = new Date("2027-03-03T09:00:00");
// generateSlots reads local getters; mirror what the page sees (timezone UTC, fixed 2027-03-03 09:00).
const slots = generateSlots(() => new Date(2027, 2, 3, 9, 0, 0));

test.beforeEach(({ browserName: _b }, testInfo) => {
  test.skip(
    testInfo.project.name !== "subpath" || !!process.env.PREVIEW_URL,
    "harness exists only in the sub-path build",
  );
});
test.use({ timezoneId: "UTC" });

const step = (page: Page, s: string) => page.getByTestId(`step-${s}`);

async function open(page: Page) {
  await page.clock.setFixedTime(NOW);
  const res = await page.goto(HARNESS);
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await expect(page.locator('[data-harness="bmtech-flow-harness"]')).toBeVisible();
}

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

const answerFor = (i: number) => (i * 3 + 1) % 4;
const expected = (() => {
  const answers = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, answerFor(i)]));
  const r = scoreAssessment(assessmentQuestions, answers, agents);
  if (!r.ok) throw new Error("test answers incomplete");
  return r.value;
})();

async function answerQuestions(page: Page, from: number, to: number) {
  for (let i = from; i < to; i++) {
    const q = assessmentQuestions[i]!;
    await page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answerFor(i)).check();
  }
}

test("ROI step shows formula and intermediates, and validates inline", async ({ page }) => {
  await open(page);
  await expect(step(page, "roi")).toBeVisible();
  await page.getByLabel("People", { exact: true }).fill("10");
  await expect(page.getByTestId("roi-formula")).toContainText("52");
  await expect(page.getByTestId("roi-annualHoursSaved")).toContainText("1,248");
  await expect(page.getByTestId("roi-annualSavings")).toContainText("56,160");
  await expect(page.getByTestId("roi-annualRunCost")).toContainText("3,600");
  await expect(page.getByTestId("roi-netAnnualBenefit")).toContainText("52,560");

  const people = page.getByLabel("People", { exact: true });
  await people.fill("abc");
  await expect(people).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("error-people")).toHaveText("Enter a number.");
  await expect(page.getByTestId("roi-results")).toHaveCount(0);
  await page.getByLabel("Hours per week", { exact: true }).fill("-1");
  await expect(page.getByTestId("error-hoursPerWeek")).toHaveText("Enter 0 or more.");

  await people.fill("10");
  await page.getByLabel("Hours per week", { exact: true }).fill("6");
  await expect(page.getByTestId("error-people")).toHaveCount(0);
  await expect(page.getByTestId("roi-results")).toBeVisible();
  await axe(page);
});

test("full revenue path: ROI, intake, assessment, result, schedule, confirmation", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("People", { exact: true }).fill("10");
  await page.getByRole("button", { name: "Continue to intake" }).click();

  // Focus moves to the new step's heading and the step is announced politely.
  await expect(page.getByRole("heading", { name: "Intake", exact: true })).toBeFocused();
  await expect(page.getByTestId("live-region")).toContainText("Intake");

  // Intake: empty submit is blocked and lists what is missing.
  await expect(step(page, "intake")).toBeVisible();
  await page.getByRole("button", { name: "Continue to assessment" }).click();
  await expect(step(page, "intake")).toBeVisible();
  const intakeError = page.getByTestId("intake-error");
  for (const k of ["industryId", "functionId", "teamSize", "goal"]) {
    await expect(intakeError).toContainText(k);
  }
  await page.getByLabel("Industry", { exact: true }).selectOption("healthcare");
  await page.getByLabel("Function", { exact: true }).selectOption("sales");
  await page.getByLabel("Team size", { exact: true }).selectOption("11-50");
  await page.getByLabel("Goal", { exact: true }).selectOption(GOALS[0]);
  await page.getByRole("button", { name: "Continue to assessment" }).click();

  // Assessment: 10 questions, unanswered blocks submit.
  await expect(step(page, "assessment")).toBeVisible();
  await expect(page.locator('[data-testid^="q-"]')).toHaveCount(10);
  await page.getByRole("button", { name: "See my result" }).click();
  await expect(page.getByTestId("assessment-error")).toBeVisible();
  await expect(step(page, "assessment")).toBeVisible();
  await answerQuestions(page, 0, 10);
  await page.getByRole("button", { name: "See my result" }).click();

  // Result matches core scoring.
  const result = step(page, "result");
  await expect(result).toBeVisible();
  await expect(page.getByTestId("result-score")).toContainText(String(expected.score));
  await expect(page.getByTestId("result-band")).toContainText(expected.band);
  for (const d of DIMENSIONS) await expect(page.getByTestId(`dimension-${d}`)).toBeVisible();
  await expect(page.locator('[data-testid^="recommendation-"]')).toHaveCount(2);
  for (const d of expected.lowest) {
    await expect(page.getByTestId(`recommendation-${d}`)).toContainText(
      dimensionRecommendations[d],
    );
  }
  expect(expected.suggestedAgentIds.length).toBeGreaterThan(0);
  await expect(page.locator('[data-testid^="suggested-agent-"]')).toHaveCount(
    expected.suggestedAgentIds.length,
  );
  for (const id of expected.suggestedAgentIds) {
    await expect(page.getByTestId(`suggested-agent-${id}`)).toBeVisible();
  }
  await expect(result.locator("[data-simulated]").first()).toBeVisible();
  await axe(page);
  await page.getByRole("button", { name: "Book a call" }).click();

  // Schedule: deterministic slots from the fixed clock.
  await expect(step(page, "schedule")).toBeVisible();
  await expect(page.locator('[data-testid^="slot-"]')).toHaveCount(slots.length);
  for (const s of slots) {
    const el = page.getByTestId(`slot-${s.id}`);
    if (s.available) await expect(el).toBeEnabled();
    else await expect(el).toBeDisabled();
  }
  await expect(page.getByRole("button", { name: "Confirm booking" })).toBeDisabled();
  const pick = slots.find((s) => s.available)!;
  await page.getByTestId(`slot-${pick.id}`).click();
  await expect(page.getByTestId(`slot-${pick.id}`)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Confirm booking" }).click();

  // Confirmation survives a reload.
  await expect(step(page, "confirmed")).toBeVisible();
  await expect(page.getByTestId("reference-code")).toHaveText(referenceCode(pick.id));
  await expect(page.getByTestId("confirmed-slot")).toContainText(pick.date);
  await expect(page.getByTestId("confirmed-slot")).toContainText(pick.time);
  await page.reload();
  await expect(step(page, "confirmed")).toBeVisible();
  await expect(page.getByTestId("reference-code")).toHaveText(referenceCode(pick.id));
});

test("reload mid-flow resumes the same step and answers", async ({ page }) => {
  await open(page);
  await page.getByLabel("People", { exact: true }).fill("7");
  await page.getByRole("button", { name: "Continue to intake" }).click();
  await page.getByLabel("Industry", { exact: true }).selectOption("manufacturing");
  await page.getByLabel("Function", { exact: true }).selectOption("finance");
  await page.getByLabel("Team size", { exact: true }).selectOption("51-200");
  await page.getByLabel("Goal", { exact: true }).selectOption(GOALS[1]!);
  await page.reload();
  await expect(step(page, "intake")).toBeVisible();
  await expect(page.getByLabel("Industry", { exact: true })).toHaveValue("manufacturing");
  await expect(page.getByLabel("Team size", { exact: true })).toHaveValue("51-200");
  await page.getByRole("button", { name: "Continue to assessment" }).click();

  await answerQuestions(page, 0, 4);
  await page.reload();
  await expect(step(page, "assessment")).toBeVisible();
  for (let i = 0; i < 4; i++) {
    const q = assessmentQuestions[i]!;
    await expect(page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answerFor(i))).toBeChecked();
  }
  await answerQuestions(page, 4, 10);
  await page.getByRole("button", { name: "See my result" }).click();
  await expect(step(page, "result")).toBeVisible();
  await expect(page.getByTestId("result-score")).toContainText(String(expected.score));
});

test("clear my data resets to defaults, announces, and stays cleared after reload", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("People", { exact: true }).fill("7");
  await page.getByRole("button", { name: "Continue to intake" }).click();
  await page.getByLabel("Industry", { exact: true }).selectOption("healthcare");
  await expect(step(page, "intake")).toBeVisible();
  expect(
    await page.evaluate(
      () => Object.keys(localStorage).filter((k) => k.startsWith("bmtech:")).length,
    ),
  ).toBeGreaterThan(0);

  const live = page.getByTestId("live-region");
  await expect(live).toHaveAttribute("aria-live", "polite");
  await page.getByRole("button", { name: "Clear my data" }).click();
  await expect(live).toContainText("cleared");
  await expect(step(page, "roi")).toBeVisible();
  await expect(page.getByLabel("People", { exact: true })).toHaveValue("5");
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bmtech:"))),
  ).toEqual([]);

  await page.reload();
  await expect(step(page, "roi")).toBeVisible();
  await expect(page.getByLabel("People", { exact: true })).toHaveValue("5");
});

const KEY = (n: string) => `bmtech:blueprint:harness-${n}`;
const seed = (page: Page, entries: Record<string, unknown>) =>
  page.addInitScript(
    ([e, v]) => {
      // Seed once, so a reload keeps whatever the page has written since.
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [k, d] of Object.entries(e as Record<string, unknown>)) {
        localStorage.setItem(k, JSON.stringify({ v, data: d }));
      }
    },
    [entries, STORE_VERSION] as const,
  );

test("focus is not moved on first load", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "ROI calculator" })).not.toBeFocused();
});

test("stored result step with no answers falls back to the earliest incomplete step", async ({
  page,
}) => {
  await seed(page, { [KEY("step")]: "result" });
  await open(page);
  await expect(step(page, "intake")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to assessment" })).toBeVisible();
});

test("stored result step with intake but partial answers falls back to assessment", async ({
  page,
}) => {
  await seed(page, {
    [KEY("step")]: "result",
    [KEY("intake")]: {
      industryId: "healthcare",
      functionId: "sales",
      teamSize: "11-50",
      goal: GOALS[0],
    },
    [KEY("answers")]: { [assessmentQuestions[0]!.id]: 1 },
  });
  await open(page);
  await expect(step(page, "assessment")).toBeVisible();
});

test("stored confirmed step with no slot, or a slot that is gone, falls back to schedule", async ({
  page,
}) => {
  const full = Object.fromEntries(assessmentQuestions.map((q) => [q.id, 1]));
  const base = {
    [KEY("step")]: "confirmed",
    [KEY("intake")]: {
      industryId: "healthcare",
      functionId: "sales",
      teamSize: "11-50",
      goal: GOALS[0],
    },
    [KEY("answers")]: full,
  };
  await seed(page, { ...base, [KEY("slot")]: null });
  await open(page);
  await expect(step(page, "schedule")).toBeVisible();

  // A booking from a past day is no longer generated: restoreSlot rejects it.
  await page.evaluate(
    ([k, v]) =>
      localStorage.setItem(
        k,
        JSON.stringify({ v, data: { slotId: "2020-01-06T10:00", referenceCode: "SIM-OLD" } }),
      ),
    [KEY("slot"), STORE_VERSION] as const,
  );
  await page.reload();
  await expect(step(page, "schedule")).toBeVisible();
  await expect(page.getByTestId("reference-code")).toHaveCount(0);
});

test.describe("storage unavailable", () => {
  test("shows the notice, keeps working in memory, and Dismiss hides it", async ({ page }) => {
    await page.addInitScript(() => {
      // A storage object whose every call throws (blocked storage).
      const deny = () => {
        throw new DOMException("denied", "SecurityError");
      };
      Object.defineProperty(window, "localStorage", {
        value: { getItem: deny, setItem: deny, removeItem: deny, key: deny, length: 0 },
      });
    });
    await open(page);
    const notice = page.getByRole("alert").filter({ hasText: "not saving data" });
    await expect(notice).toBeVisible();

    // The flow still progresses in memory.
    await page.getByLabel("People", { exact: true }).fill("9");
    await page.getByRole("button", { name: "Continue to intake" }).click();
    await expect(step(page, "intake")).toBeVisible();
    await page.getByLabel("Industry", { exact: true }).selectOption("healthcare");
    await expect(page.getByLabel("Industry", { exact: true })).toHaveValue("healthcare");
    await expect(notice).toBeVisible();

    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(notice).toHaveCount(0);
  });

  test("shows the notice when reading window.localStorage throws", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      });
    });
    await open(page);
    await expect(page.getByRole("alert").filter({ hasText: "not saving data" })).toBeVisible();
  });
});
