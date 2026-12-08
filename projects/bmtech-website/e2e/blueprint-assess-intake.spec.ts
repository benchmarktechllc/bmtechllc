import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import * as content from "../src/content";
import { agents, assessmentQuestions, dimensionRecommendations } from "../src/content";
import { DIMENSIONS, scoreAssessment } from "../src/core/assessment";
import { GOALS } from "../src/core/flow";
import { STORE_VERSION } from "../src/core/store";

/*
 * SELECTOR CONTRACT for /blueprint/assess/ (Slice 10 part 2: intake, assessment, result).
 * Same page, store-driven steps as part 1: only the current step renders, container
 * data-testid="step-<roi|intake|assessment|result>", exactly one visible h1 (the page h1; step
 * headings are h2). Store keys (concept "blueprint", no prefix): bmtech:blueprint:step | roi | intake | answers.
 *
 * ROI -> intake: button named /^Continue/ inside step-roi (always enabled when ROI is valid).
 * Step change (not first load): the step's h2 gets focus (tabindex=-1), accessible names exactly
 *   "Intake", "Assessment", "Result"; data-testid="live-region" (polite) then contains the step title.
 *
 * Intake (step-intake): native <select>s, getByLabel exact: "Industry" (option value = industry id),
 *   "Function" (value = function id), "Team size" ("1-10"|"11-50"|"51-200"|"200+"), "Goal" (value = GOALS entry),
 *   each with an empty first option. Buttons: "Continue to assessment" (submit), /^Back/ (to ROI, keeps data).
 *   Empty/partial submit stays on the step and shows data-testid="intake-error" (role alert) whose text
 *   names the missing fields by their visible labels, in the order Industry, Function, Team size, Goal.
 *   Focus moves to intake-error or to the first missing select. Selecting fixes nothing silently:
 *   the error clears on the next valid submit. Selects persist on change (no submit needed).
 *
 * Assessment (step-assessment): one <fieldset data-testid="q-<questionId>"> per question (10), each with a
 *   <legend> = the prompt and 4 native radios in option order (radio index i == answer value i), sharing a name.
 *   Fieldsets are grouped by dimension: 5 elements data-testid="dimension-group-<dimensionId>", in DIMENSIONS
 *   order, each containing its two q-* fieldsets and a visible heading with the human dimensionLabels text.
 *   Buttons: "See my result" (submit), /^Back/ (to intake, keeps answers). Unanswered submit stays on the
 *   step, shows data-testid="assessment-error" (role alert), and focus moves to the first unanswered fieldset
 *   (or its first radio). Answers persist on change.
 *
 * Result (step-result): "result-score" (text contains the integer), "result-band" (Foundations|Emerging|Ready),
 *   "dimension-<id>" x5 (each contains the human label from the NEW content export dimensionLabels, plus "x / 6"
 *   style score digits), "recommendation-<id>" only for the two lowest dimensions (contains
 *   dimensionRecommendations text), "suggested-agent-<agentId>" per suggestedAgentIds (<=3), each containing an
 *   <a> whose href ends /blueprint/catalog/agents/<slug>/ (base path aware, trailing slash), "intake-echo"
 *   containing the chosen industry name, function name, team size and goal, and a [data-simulated] Simulated
 *   badge inside step-result. Button "Edit answers" returns to step-assessment with answers kept.
 *   Reloading on result resumes on result.
 * New content export: dimensionLabels: Record<Dimension,string> from src/content (human, distinct).
 * Storage notice: text "not saving data", button "Dismiss" (located by text, not role).
 */

const ASSESS = "blueprint/assess/";
const KEY = (n: string) => `bmtech:blueprint:${n}`;
const LABELS = (content as unknown as { dimensionLabels?: Record<string, string> }).dimensionLabels;

const INTAKE = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: "11-50",
  goal: GOALS[0],
} as const;
const answerFor = (i: number) => (i * 3 + 1) % 4;

const step = (page: Page, s: string) => page.getByTestId(`step-${s}`);
const sel = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

function expectedFor(answers: Record<string, number>) {
  const r = scoreAssessment(assessmentQuestions, answers, agents);
  if (!r.ok) throw new Error("incomplete answers");
  return r.value;
}
const uniform = (n: number) => Object.fromEntries(assessmentQuestions.map((q) => [q.id, n]));
const mixed = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, answerFor(i)]));

async function openAt(page: Page, s = "roi") {
  await page.goto(ASSESS);
  await expect(step(page, s)).toBeVisible();
}

async function fillIntake(page: Page) {
  await sel(page, "Industry").selectOption(INTAKE.industryId);
  await sel(page, "Function").selectOption(INTAKE.functionId);
  await sel(page, "Team size").selectOption(INTAKE.teamSize);
  await sel(page, "Goal").selectOption(INTAKE.goal);
}

async function answer(page: Page, answers: Record<string, number>, only?: number[]) {
  for (const [i, q] of assessmentQuestions.entries()) {
    if (only && !only.includes(i)) continue;
    await page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answers[q.id]!).check();
  }
}

async function toIntake(page: Page) {
  await openAt(page);
  await step(page, "roi")
    .getByRole("button", { name: /^Continue/ })
    .click();
  await expect(step(page, "intake")).toBeVisible();
}
async function toAssessment(page: Page) {
  await toIntake(page);
  await fillIntake(page);
  await page.getByRole("button", { name: "Continue to assessment" }).click();
  await expect(step(page, "assessment")).toBeVisible();
}
async function toResult(page: Page, answers: Record<string, number>) {
  await toAssessment(page);
  await answer(page, answers);
  await page.getByRole("button", { name: "See my result" }).click();
  await expect(step(page, "result")).toBeVisible();
}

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

const sizes = [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const;

for (const [name, size] of sizes) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test("ROI Continue moves to intake, focuses and announces the heading", async ({ page }) => {
      await openAt(page);
      await step(page, "roi")
        .getByRole("button", { name: /^Continue/ })
        .click();
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, "Intake")).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText("Intake");
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("intake: labelled native selects, axe, no overflow", async ({ page }) => {
      await toIntake(page);
      for (const n of ["Industry", "Function", "Team size", "Goal"]) {
        await expect(sel(page, n)).toBeVisible();
        expect(await sel(page, n).evaluate((e) => e.tagName)).toBe("SELECT");
        await expect(sel(page, n)).toHaveValue("");
      }
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });

    test("intake: empty submit is blocked, lists missing fields in order, moves focus", async ({
      page,
    }) => {
      await toIntake(page);
      await page.getByRole("button", { name: "Continue to assessment" }).click();
      await expect(step(page, "intake")).toBeVisible();
      const err = page.getByTestId("intake-error");
      await expect(err).toBeVisible();
      await expect(err).toContainText(/Industry[\s\S]*Function[\s\S]*Team size[\s\S]*Goal/);
      const focus = await page.evaluate(() => {
        const a = document.activeElement;
        return {
          inError: !!a?.closest('[data-testid="intake-error"]'),
          label: a?.id ? (document.querySelector(`label[for="${a.id}"]`)?.textContent ?? "") : "",
          tag: a?.tagName,
        };
      });
      expect(focus.inError || (focus.tag === "SELECT" && /Industry/.test(focus.label))).toBe(true);
      await expectNoSeriousAxe(page);

      // Partial: only the still-missing ones are listed.
      await sel(page, "Industry").selectOption("healthcare");
      await sel(page, "Team size").selectOption("1-10");
      await page.getByRole("button", { name: "Continue to assessment" }).click();
      await expect(err).toContainText(/Function[\s\S]*Goal/);
      await expect(err).not.toContainText("Industry");
      await expect(err).not.toContainText("Team size");
    });

    test("intake complete advances to assessment with heading focus and announcement", async ({
      page,
    }) => {
      await toAssessment(page);
      await expect(heading(page, "Assessment")).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText("Assessment");
      await expect(page.getByTestId("intake-error")).toHaveCount(0);
    });

    test("assessment: 10 fieldsets grouped by the 5 dimensions with labels, axe, no overflow", async ({
      page,
    }) => {
      await toAssessment(page);
      await expect(page.locator('[data-testid^="q-"]')).toHaveCount(10);
      for (const q of assessmentQuestions) {
        const fs = page.getByTestId(`q-${q.id}`);
        expect(await fs.evaluate((e) => e.tagName)).toBe("FIELDSET");
        await expect(fs.locator("legend")).toContainText(q.prompt);
        await expect(fs.getByRole("radio")).toHaveCount(4);
        for (const [i, o] of q.options.entries()) {
          await expect(fs.getByRole("radio").nth(i)).toBeVisible();
          await expect(fs.getByText(o, { exact: true })).toBeVisible();
        }
      }
      expect(LABELS, "content.dimensionLabels").toBeDefined();
      const groups = page.locator('[data-testid^="dimension-group-"]');
      await expect(groups).toHaveCount(5);
      for (const [i, d] of DIMENSIONS.entries()) {
        const g = page.getByTestId(`dimension-group-${d}`);
        await expect(groups.nth(i)).toHaveAttribute("data-testid", `dimension-group-${d}`);
        await expect(g).toContainText(LABELS![d]!);
        await expect(g.locator('[data-testid^="q-"]')).toHaveCount(2);
      }
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });

    test("assessment: unanswered blocks submit, errors, focuses first unanswered fieldset", async ({
      page,
    }) => {
      await toAssessment(page);
      await answer(page, mixed, [0, 1, 2]);
      await page.getByRole("button", { name: "See my result" }).click();
      await expect(step(page, "assessment")).toBeVisible();
      await expect(page.getByTestId("assessment-error")).toBeVisible();
      const firstUnanswered = assessmentQuestions[3]!.id;
      const inFirst = await page.evaluate((id) => {
        const a = document.activeElement;
        return !!a?.closest(`[data-testid="q-${id}"]`);
      }, firstUnanswered);
      const inError = await page.evaluate(
        () => !!document.activeElement?.closest('[data-testid="assessment-error"]'),
      );
      expect(inFirst || inError, "focus on first unanswered fieldset (or the error)").toBe(true);
      await expectNoSeriousAxe(page);
      await expect(step(page, "result")).toHaveCount(0);
    });

    test("result: score, band, dimensions, recommendations, agents, echo, Simulated, axe", async ({
      page,
    }) => {
      await toResult(page, mixed);
      const exp = expectedFor(mixed);
      await expect(heading(page, "Result")).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText("Result");
      await expect(page.getByTestId("result-score")).toContainText(String(exp.score));
      await expect(page.getByTestId("result-band")).toContainText(exp.band);
      for (const d of exp.dimensions) {
        const el = page.getByTestId(`dimension-${d.id}`);
        await expect(el).toBeVisible();
        await expect(el).toContainText(LABELS![d.id]!);
        await expect(el).toContainText(String(d.score));
      }
      await expect(page.locator('[data-testid^="recommendation-"]')).toHaveCount(2);
      for (const d of exp.lowest) {
        await expect(page.getByTestId(`recommendation-${d}`)).toContainText(
          dimensionRecommendations[d],
        );
      }
      expect(exp.suggestedAgentIds.length).toBeGreaterThan(0);
      expect(exp.suggestedAgentIds.length).toBeLessThanOrEqual(3);
      await expect(page.locator('[data-testid^="suggested-agent-"]')).toHaveCount(
        exp.suggestedAgentIds.length,
      );
      for (const id of exp.suggestedAgentIds) {
        const slug = agents.find((a) => a.id === id)!.slug;
        const link = page.getByTestId(`suggested-agent-${id}`).locator("a").first();
        await expect(link).toHaveAttribute(
          "href",
          new RegExp(`/blueprint/catalog/agents/${slug}/$`),
        );
      }
      const echo = page.getByTestId("intake-echo");
      await expect(echo).toContainText("Healthcare");
      await expect(echo).toContainText("Sales");
      await expect(echo).toContainText("11-50");
      await expect(echo).toContainText(INTAKE.goal);
      await expect(step(page, "result").locator("[data-simulated]").first()).toBeVisible();
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
    });

    for (const [n, band, score] of [
      [0, "Foundations", 0],
      [2, "Emerging", 67],
      [3, "Ready", 100],
    ] as const) {
      test(`all answers ${n} gives ${band} (${score})`, async ({ page }) => {
        // Fixtures verified against core: round(sum/30*100) = 0, 67, 100.
        expect(expectedFor(uniform(n))).toMatchObject({ score, band });
        await toResult(page, uniform(n));
        await expect(page.getByTestId("result-score")).toContainText(String(score));
        await expect(page.getByTestId("result-band")).toContainText(band);
        for (const d of DIMENSIONS) {
          await expect(page.getByTestId(`dimension-${d}`)).toContainText(String(n * 2));
        }
        // Ties: every dimension equal, so the two lowest are the first two in dimension order.
        for (const d of DIMENSIONS.slice(0, 2)) {
          await expect(page.getByTestId(`recommendation-${d}`)).toBeVisible();
        }
        await expect(page.locator('[data-testid^="recommendation-"]')).toHaveCount(2);
      });
    }

    test("Back and Edit answers navigate and keep all answers", async ({ page }) => {
      await toResult(page, mixed);
      await page.getByRole("button", { name: "Edit answers" }).click();
      await expect(step(page, "assessment")).toBeVisible();
      await expect(heading(page, "Assessment")).toBeFocused();
      for (const [i, q] of assessmentQuestions.entries()) {
        await expect(
          page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answerFor(i)),
        ).toBeChecked();
      }
      await page.getByRole("button", { name: /^Back/ }).click();
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, "Intake")).toBeFocused();
      await expect(sel(page, "Industry")).toHaveValue(INTAKE.industryId);
      await expect(sel(page, "Function")).toHaveValue(INTAKE.functionId);
      await expect(sel(page, "Team size")).toHaveValue(INTAKE.teamSize);
      await expect(sel(page, "Goal")).toHaveValue(INTAKE.goal);
      await page.getByRole("button", { name: /^Back/ }).click();
      await expect(step(page, "roi")).toBeVisible();
      await expect(sel(page, "People")).toHaveValue("5");
      // Forward again: nothing was lost, so the flow can go straight through.
      await step(page, "roi")
        .getByRole("button", { name: /^Continue/ })
        .click();
      await page.getByRole("button", { name: "Continue to assessment" }).click();
      await page.getByRole("button", { name: "See my result" }).click();
      await expect(step(page, "result")).toBeVisible();
      await expect(page.getByTestId("result-score")).toContainText(
        String(expectedFor(mixed).score),
      );
    });

    test("changing an answer after Edit updates the result", async ({ page }) => {
      await toResult(page, uniform(0));
      await page.getByRole("button", { name: "Edit answers" }).click();
      await answer(page, uniform(3));
      await page.getByRole("button", { name: "See my result" }).click();
      await expect(page.getByTestId("result-score")).toContainText("100");
      await expect(page.getByTestId("result-band")).toContainText("Ready");
    });

    test("persistence: resumes after reload on intake, assessment and result", async ({ page }) => {
      await toIntake(page);
      await sel(page, "Industry").selectOption("manufacturing");
      await sel(page, "Goal").selectOption(GOALS[1]);
      await page.reload();
      await expect(step(page, "intake")).toBeVisible();
      await expect(sel(page, "Industry")).toHaveValue("manufacturing");
      await expect(sel(page, "Goal")).toHaveValue(GOALS[1]);
      await expect(sel(page, "Function")).toHaveValue("");

      await sel(page, "Function").selectOption("finance");
      await sel(page, "Team size").selectOption("51-200");
      await page.getByRole("button", { name: "Continue to assessment" }).click();
      await answer(page, mixed, [0, 1, 2, 3]);
      await page.reload();
      await expect(step(page, "assessment")).toBeVisible();
      for (const i of [0, 1, 2, 3]) {
        await expect(
          page.getByTestId(`q-${assessmentQuestions[i]!.id}`).getByRole("radio").nth(answerFor(i)),
        ).toBeChecked();
      }
      await expect(
        page.getByTestId(`q-${assessmentQuestions[4]!.id}`).getByRole("radio").nth(0),
      ).not.toBeChecked();
      await answer(page, mixed);
      await page.getByRole("button", { name: "See my result" }).click();
      await expect(step(page, "result")).toBeVisible();
      await page.reload();
      await expect(step(page, "result")).toBeVisible();
      await expect(page.getByTestId("result-score")).toContainText(
        String(expectedFor(mixed).score),
      );
      await expect(page.getByTestId("intake-echo")).toContainText("Manufacturing");
      // First load does not steal focus.
      await expect(heading(page, "Result")).not.toBeFocused();
    });

    test("stale or inconsistent stored step resolves without a dead end", async ({ page }) => {
      await seed(page, { [KEY("step")]: "result" });
      await openAt(page, "intake");
      await expect(page.getByRole("button", { name: "Continue to assessment" })).toBeVisible();
    });
  });
}

test.describe("stored state resolution (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("result with intake but partial answers resolves to assessment, keeping answers", async ({
    page,
  }) => {
    await seed(page, {
      [KEY("step")]: "result",
      [KEY("intake")]: INTAKE,
      [KEY("answers")]: { [assessmentQuestions[0]!.id]: 2 },
    });
    await openAt(page, "assessment");
    await expect(
      page.getByTestId(`q-${assessmentQuestions[0]!.id}`).getByRole("radio").nth(2),
    ).toBeChecked();
    await answer(page, mixed);
    await page.getByRole("button", { name: "See my result" }).click();
    await expect(step(page, "result")).toBeVisible();
  });

  test("assessment step with empty intake resolves to intake", async ({ page }) => {
    await seed(page, { [KEY("step")]: "assessment" });
    await openAt(page, "intake");
    await expect(sel(page, "Industry")).toBeVisible();
  });

  test("corrupt stored values fall back to defaults and the flow still works", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bmtech:blueprint:step", "{not json");
      localStorage.setItem(
        "bmtech:blueprint:intake",
        JSON.stringify({ v: 1, data: { industryId: "nope" } }),
      );
      localStorage.setItem("bmtech:blueprint:answers", JSON.stringify({ v: 1, data: [1, 2] }));
    });
    await openAt(page, "roi");
    await step(page, "roi")
      .getByRole("button", { name: /^Continue/ })
      .click();
    await expect(step(page, "intake")).toBeVisible();
    await expect(sel(page, "Industry")).toHaveValue("");
  });

  test("result step with a full valid state renders the result straight away", async ({ page }) => {
    await seed(page, {
      [KEY("step")]: "result",
      [KEY("intake")]: INTAKE,
      [KEY("answers")]: uniform(2),
    });
    await openAt(page, "result");
    await expect(page.getByTestId("result-score")).toContainText("67");
    await expect(page.getByTestId("result-band")).toContainText("Emerging");
  });
});

test.describe("storage unavailable (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("notice shows, flow completes in memory, Dismiss hides it", async ({ page }) => {
    await page.addInitScript(() => {
      const deny = () => {
        throw new DOMException("denied", "SecurityError");
      };
      Object.defineProperty(window, "localStorage", {
        value: { getItem: deny, setItem: deny, removeItem: deny, key: deny, length: 0 },
      });
    });
    await openAt(page);
    const notice = page.getByText("not saving data");
    await expect(notice).toBeVisible();

    await toAssessment(page);
    await answer(page, uniform(2));
    await page.getByRole("button", { name: "See my result" }).click();
    await expect(step(page, "result")).toBeVisible();
    await expect(page.getByTestId("result-score")).toContainText("67");
    await expect(page.getByTestId("intake-echo")).toContainText("Healthcare");
    await expect(notice).toBeVisible();

    // Back navigation still keeps the in-memory answers.
    await page.getByRole("button", { name: "Edit answers" }).click();
    await expect(
      page.getByTestId(`q-${assessmentQuestions[0]!.id}`).getByRole("radio").nth(2),
    ).toBeChecked();

    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(notice).toHaveCount(0);
    await expect(step(page, "assessment")).toBeVisible();
  });
});

test.describe("keyboard only (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("complete intake and assessment with Tab, arrows, Space and Enter", async ({ page }) => {
    await openAt(page);
    await step(page, "roi")
      .getByRole("button", { name: /^Continue/ })
      .focus();
    await page.keyboard.press("Enter");
    await expect(step(page, "intake")).toBeVisible();
    await expect(heading(page, "Intake")).toBeFocused();

    // Tab to each select in DOM order and choose with the keyboard (type-ahead / arrows).
    const order = ["Industry", "Function", "Team size", "Goal"];
    for (const n of order) {
      let reached = false;
      for (let i = 0; i < 6 && !reached; i++) {
        await page.keyboard.press("Tab");
        reached = await sel(page, n).evaluate((e) => e === document.activeElement);
      }
      expect(reached, `${n} reachable by Tab`).toBe(true);
      await page.keyboard.press("ArrowDown");
      await expect(sel(page, n)).not.toHaveValue("");
    }
    // Reach and press the submit button by keyboard.
    let onSubmit = false;
    for (let i = 0; i < 6 && !onSubmit; i++) {
      await page.keyboard.press("Tab");
      onSubmit = await page
        .getByRole("button", { name: "Continue to assessment" })
        .evaluate((e) => e === document.activeElement);
    }
    expect(onSubmit, "Continue to assessment reachable by Tab").toBe(true);
    await page.keyboard.press("Enter");
    await expect(step(page, "assessment")).toBeVisible();
    await expect(heading(page, "Assessment")).toBeFocused();

    // Each fieldset: Tab into the group, Space selects the focused radio, ArrowRight/Down moves and selects.
    for (const [i, q] of assessmentQuestions.entries()) {
      const radios = page.getByTestId(`q-${q.id}`).getByRole("radio");
      let inGroup = false;
      for (let t = 0; t < 8 && !inGroup; t++) {
        await page.keyboard.press("Tab");
        inGroup = await page.evaluate(
          (id) => !!document.activeElement?.closest(`[data-testid="q-${id}"]`),
          q.id,
        );
      }
      expect(inGroup, `${q.id} reachable by Tab`).toBe(true);
      if (i % 2 === 0) {
        await page.keyboard.press("Space"); // selects the first radio (value 0)
        await expect(radios.nth(0)).toBeChecked();
        await page.keyboard.press("ArrowDown"); // value 1
        await expect(radios.nth(1)).toBeChecked();
      } else {
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("ArrowDown");
        expect(
          await radios.evaluateAll(
            (rs) => rs.filter((r) => (r as HTMLInputElement).checked).length,
          ),
        ).toBe(1);
      }
    }
    let onResult = false;
    for (let i = 0; i < 6 && !onResult; i++) {
      await page.keyboard.press("Tab");
      onResult = await page
        .getByRole("button", { name: "See my result" })
        .evaluate((e) => e === document.activeElement);
    }
    expect(onResult, "See my result reachable by Tab").toBe(true);
    await page.keyboard.press("Enter");
    await expect(step(page, "result")).toBeVisible();
    await expect(heading(page, "Result")).toBeFocused();
    await expect(page.getByTestId("result-score")).toBeVisible();
  });
});
