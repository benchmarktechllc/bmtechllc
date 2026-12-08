import { test, expect } from "./fixtures";
import * as content from "../src/content";
import { agents, assessmentQuestions, dimensionRecommendations } from "../src/content";
import { DIMENSIONS } from "../src/core/assessment";
import { GOALS } from "../src/core/flow";
import {
  INTAKE,
  KEY,
  TITLES,
  WORDING,
  announcement,
  answer,
  answerFor,
  btn,
  expectNoSeriousAxe,
  expectedFor,
  heading,
  mixed,
  noHorizontalOverflow,
  openAt,
  seed,
  sel,
  sizes,
  step,
  toAssessment,
  toIntake,
  toResult,
  uniform,
} from "./control-room-deploy-helpers";

/* Slice 14 part 2: intake, readiness scan, report. Contract: see control-room-deploy-helpers.ts. */

const LABELS = (content as unknown as { dimensionLabels?: Record<string, string> }).dimensionLabels;

for (const [name, size] of sizes) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test("ROI Continue moves to Brief, focuses and announces the heading", async ({ page }) => {
      await openAt(page);
      await btn(page, WORDING.next).click();
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, TITLES.intake)).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText(announcement("intake"));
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
      await btn(page, WORDING.toAssessment).click();
      await expect(step(page, "intake")).toBeVisible();
      const err = page.getByTestId("intake-error");
      await expect(err).toBeVisible();
      await expect(err).toHaveAttribute("role", "alert");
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

      await sel(page, "Industry").selectOption("healthcare");
      await sel(page, "Team size").selectOption("1-10");
      await btn(page, WORDING.toAssessment).click();
      await expect(err).toContainText(/Function[\s\S]*Goal/);
      await expect(err).not.toContainText("Industry");
      await expect(err).not.toContainText("Team size");
    });

    test("intake complete advances to the readiness scan with heading focus and announcement", async ({
      page,
    }) => {
      await toAssessment(page);
      await expect(heading(page, TITLES.assessment)).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText(announcement("assessment"));
      await expect(page.getByTestId("intake-error")).toHaveCount(0);
    });

    test("scan: 10 fieldsets grouped by the 5 dimensions with labels, axe, no overflow", async ({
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

    test("scan: unanswered blocks submit, errors, focuses first unanswered fieldset", async ({
      page,
    }) => {
      await toAssessment(page);
      await answer(page, mixed, [0, 1, 2]);
      await btn(page, WORDING.toResult).click();
      await expect(step(page, "assessment")).toBeVisible();
      await expect(page.getByTestId("assessment-error")).toBeVisible();
      await expect(page.getByTestId("assessment-error")).toHaveAttribute("role", "alert");
      const firstUnanswered = assessmentQuestions[3]!.id;
      const ok = await page.evaluate((id) => {
        const a = document.activeElement;
        return (
          !!a?.closest(`[data-testid="q-${id}"]`) ||
          !!a?.closest('[data-testid="assessment-error"]')
        );
      }, firstUnanswered);
      expect(ok, "focus on first unanswered fieldset (or the error)").toBe(true);
      await expectNoSeriousAxe(page);
      await expect(step(page, "result")).toHaveCount(0);
    });

    test("report: score, band, dimensions, recommendations, agents, echo, Simulated, axe", async ({
      page,
    }, testInfo) => {
      const prefix = testInfo.project.name === "subpath" ? "/preview/e2e" : "";
      await toResult(page, mixed);
      const exp = expectedFor(mixed);
      await expect(heading(page, TITLES.result)).toBeFocused();
      await expect(page.getByTestId("live-region")).toContainText(announcement("result"));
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
        await expect(link).toHaveAttribute("href", `${prefix}/control-room/agents/${slug}/`);
        await expect(link).not.toHaveAttribute("href", /\/blueprint\//);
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

    test("a suggested agent link opens the Control Room agent page", async ({ page }) => {
      await toResult(page, mixed);
      const id = expectedFor(mixed).suggestedAgentIds[0]!;
      const agent = agents.find((a) => a.id === id)!;
      await page.getByTestId(`suggested-agent-${id}`).locator("a").first().click();
      await expect(page).toHaveURL(new RegExp(`/control-room/agents/${agent.slug}/?$`));
      await expect(page.getByRole("heading", { level: 1 })).toContainText(agent.name);
    });

    for (const [n, band, score] of [
      [0, "Foundations", 0],
      [2, "Emerging", 67],
      [3, "Ready", 100],
    ] as const) {
      test(`all answers ${n} gives ${band} (${score})`, async ({ page }) => {
        expect(expectedFor(uniform(n))).toMatchObject({ score, band });
        await toResult(page, uniform(n));
        await expect(page.getByTestId("result-score")).toContainText(String(score));
        await expect(page.getByTestId("result-band")).toContainText(band);
        for (const d of DIMENSIONS) {
          await expect(page.getByTestId(`dimension-${d}`)).toContainText(String(n * 2));
        }
        for (const d of DIMENSIONS.slice(0, 2)) {
          await expect(page.getByTestId(`recommendation-${d}`)).toBeVisible();
        }
        await expect(page.locator('[data-testid^="recommendation-"]')).toHaveCount(2);
      });
    }

    test("Back and Edit answers navigate and keep all answers", async ({ page }) => {
      await toResult(page, mixed);
      await btn(page, WORDING.edit).click();
      await expect(step(page, "assessment")).toBeVisible();
      await expect(heading(page, TITLES.assessment)).toBeFocused();
      for (const [i, q] of assessmentQuestions.entries()) {
        await expect(
          page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answerFor(i)),
        ).toBeChecked();
      }
      await btn(page, WORDING.back).click();
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, TITLES.intake)).toBeFocused();
      await expect(sel(page, "Industry")).toHaveValue(INTAKE.industryId);
      await expect(sel(page, "Function")).toHaveValue(INTAKE.functionId);
      await expect(sel(page, "Team size")).toHaveValue(INTAKE.teamSize);
      await expect(sel(page, "Goal")).toHaveValue(INTAKE.goal);
      await btn(page, WORDING.back).click();
      await expect(step(page, "roi")).toBeVisible();
      await expect(sel(page, "People")).toHaveValue("5");
      await btn(page, WORDING.next).click();
      await btn(page, WORDING.toAssessment).click();
      await btn(page, WORDING.toResult).click();
      await expect(step(page, "result")).toBeVisible();
      await expect(page.getByTestId("result-score")).toContainText(
        String(expectedFor(mixed).score),
      );
    });

    test("changing an answer after Edit updates the report", async ({ page }) => {
      await toResult(page, uniform(0));
      await btn(page, WORDING.edit).click();
      await answer(page, uniform(3));
      await btn(page, WORDING.toResult).click();
      await expect(page.getByTestId("result-score")).toContainText("100");
      await expect(page.getByTestId("result-band")).toContainText("Ready");
    });

    test("persistence: resumes after reload on intake, scan and report", async ({ page }) => {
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
      await btn(page, WORDING.toAssessment).click();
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
      await btn(page, WORDING.toResult).click();
      await expect(step(page, "result")).toBeVisible();
      await page.reload();
      await expect(step(page, "result")).toBeVisible();
      await expect(page.getByTestId("result-score")).toContainText(
        String(expectedFor(mixed).score),
      );
      await expect(page.getByTestId("intake-echo")).toContainText("Manufacturing");
      await expect(heading(page, TITLES.result)).not.toBeFocused();
      for (const k of ["step", "intake", "answers"]) {
        expect(await page.evaluate((key) => localStorage.getItem(key), KEY(k))).not.toBeNull();
      }
    });

    test("stale or inconsistent stored step resolves without a dead end", async ({ page }) => {
      await seed(page, { [KEY("step")]: "result" });
      await openAt(page, "intake");
      await expect(btn(page, WORDING.toAssessment)).toBeVisible();
    });
  });
}

test.describe("stored state resolution (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("report with intake but partial answers resolves to the scan, keeping answers", async ({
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
    await btn(page, WORDING.toResult).click();
    await expect(step(page, "result")).toBeVisible();
  });

  test("scan step with empty intake resolves to the brief", async ({ page }) => {
    await seed(page, { [KEY("step")]: "assessment" });
    await openAt(page, "intake");
    await expect(sel(page, "Industry")).toBeVisible();
  });

  test("corrupt stored values fall back to defaults and the flow still works", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bmtech:control-room:step", "{not json");
      localStorage.setItem(
        "bmtech:control-room:intake",
        JSON.stringify({ v: 1, data: { industryId: "nope" } }),
      );
      localStorage.setItem("bmtech:control-room:answers", JSON.stringify({ v: 1, data: [1, 2] }));
      localStorage.setItem("bmtech:control-room:roi", "<script>alert(1)</script>");
    });
    await openAt(page, "roi");
    await expect(sel(page, "People")).toHaveValue("5");
    await btn(page, WORDING.next).click();
    await expect(step(page, "intake")).toBeVisible();
    await expect(sel(page, "Industry")).toHaveValue("");
  });

  test("report step with a full valid state renders straight away", async ({ page }) => {
    await seed(page, {
      [KEY("step")]: "result",
      [KEY("intake")]: INTAKE,
      [KEY("answers")]: uniform(2),
    });
    await openAt(page, "result");
    await expect(page.getByTestId("result-score")).toContainText("67");
    await expect(page.getByTestId("result-band")).toContainText("Emerging");
  });

  test("Blueprint keys do not leak into the Control Room flow", async ({ page }) => {
    await seed(page, {
      "bmtech:blueprint:step": "result",
      "bmtech:blueprint:intake": INTAKE,
      "bmtech:blueprint:answers": uniform(2),
    });
    await openAt(page, "roi");
    await btn(page, WORDING.next).click();
    await expect(sel(page, "Industry")).toHaveValue("");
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
    await btn(page, WORDING.toResult).click();
    await expect(step(page, "result")).toBeVisible();
    await expect(page.getByTestId("result-score")).toContainText("67");
    await expect(page.getByTestId("intake-echo")).toContainText("Healthcare");
    await expect(notice).toBeVisible();

    await btn(page, WORDING.edit).click();
    await expect(
      page.getByTestId(`q-${assessmentQuestions[0]!.id}`).getByRole("radio").nth(2),
    ).toBeChecked();

    await btn(page, "Dismiss").click();
    await expect(notice).toHaveCount(0);
    await expect(step(page, "assessment")).toBeVisible();
  });
});

test.describe("keyboard only (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("complete brief and scan with Tab, arrows, Space and Enter", async ({ page }) => {
    await openAt(page);
    await btn(page, WORDING.next).focus();
    await page.keyboard.press("Enter");
    await expect(step(page, "intake")).toBeVisible();
    await expect(heading(page, TITLES.intake)).toBeFocused();

    for (const n of ["Industry", "Function", "Team size", "Goal"]) {
      let reached = false;
      for (let i = 0; i < 6 && !reached; i++) {
        await page.keyboard.press("Tab");
        reached = await sel(page, n).evaluate((e) => e === document.activeElement);
      }
      expect(reached, `${n} reachable by Tab`).toBe(true);
      await page.keyboard.press("ArrowDown");
      await expect(sel(page, n)).not.toHaveValue("");
    }
    let onSubmit = false;
    for (let i = 0; i < 6 && !onSubmit; i++) {
      await page.keyboard.press("Tab");
      onSubmit = await btn(page, WORDING.toAssessment).evaluate(
        (e) => e === document.activeElement,
      );
    }
    expect(onSubmit, "intake submit reachable by Tab").toBe(true);
    await page.keyboard.press("Enter");
    await expect(step(page, "assessment")).toBeVisible();
    await expect(heading(page, TITLES.assessment)).toBeFocused();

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
        await page.keyboard.press("Space");
        await expect(radios.nth(0)).toBeChecked();
        await page.keyboard.press("ArrowDown");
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
      onResult = await btn(page, WORDING.toResult).evaluate((e) => e === document.activeElement);
    }
    expect(onResult, "scan submit reachable by Tab").toBe(true);
    await page.keyboard.press("Enter");
    await expect(step(page, "result")).toBeVisible();
    await expect(heading(page, TITLES.result)).toBeFocused();
    await expect(page.getByTestId("result-score")).toBeVisible();
  });
});
