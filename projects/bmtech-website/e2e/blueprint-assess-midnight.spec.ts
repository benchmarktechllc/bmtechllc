import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { assessmentQuestions } from "../src/content";
import { GOALS } from "../src/core/flow";
import { referenceCode } from "../src/core/scheduler";
import { STORE_VERSION } from "../src/core/store";

/*
 * Slots regenerate at local midnight (SPEC scheduler). The clock is installed at 23:59:50 local (UTC pinned);
 * after it passes midnight the first slot date moves from Thu 2027-03-04 to Fri 2027-03-05. A confirmed step whose
 * slot no longer exists drops back to the schedule step.
 */

test.use({ timezoneId: "UTC" });

const ASSESS = "blueprint/assess/";
const KEY = (n: string) => `bmtech:blueprint:${n}`;
const INTAKE = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: "11-50",
  goal: GOALS[0],
} as const;
const answers = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, (i * 3 + 1) % 4]));
const BEFORE = "2027-03-03T23:59:50Z";

const seed = (page: Page, step: string, slotId: string | null) =>
  page.addInitScript(
    ([entries, v]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [k, d] of Object.entries(entries as Record<string, unknown>))
        localStorage.setItem(k, JSON.stringify({ v, data: d }));
    },
    [
      {
        [KEY("step")]: step,
        [KEY("intake")]: INTAKE,
        [KEY("answers")]: answers,
        [KEY("slot")]: slotId ? { slotId, referenceCode: referenceCode(slotId) } : null,
      },
      STORE_VERSION,
    ] as const,
  );

const radios = (page: Page) => page.getByTestId("step-schedule").getByRole("radio");

test("schedule step: slot list moves to the next day after local midnight", async ({ page }) => {
  await seed(page, "schedule", null);
  await page.clock.install({ time: new Date(BEFORE) });
  await page.goto(ASSESS);
  await expect(page.getByTestId("step-schedule")).toBeVisible();
  await expect(radios(page).first()).toHaveAttribute("value", "2027-03-04T10:00");
  await page.clock.runFor(15_000); // now 00:00:05 on Thu
  await expect(radios(page).first()).toHaveAttribute("value", "2027-03-05T10:00");
  await expect(radios(page)).toHaveCount(30);
});

test("slot refresh does not fire early: still the same list before midnight", async ({ page }) => {
  await seed(page, "schedule", null);
  await page.clock.install({ time: new Date(BEFORE) });
  await page.goto(ASSESS);
  await expect(radios(page).first()).toHaveAttribute("value", "2027-03-04T10:00");
  await page.clock.runFor(5_000);
  await expect(radios(page).first()).toHaveAttribute("value", "2027-03-04T10:00");
});

test("confirmed step drops back to schedule when its slot disappears at midnight", async ({
  page,
}) => {
  await seed(page, "confirmed", "2027-03-04T10:00");
  await page.clock.install({ time: new Date(BEFORE) });
  await page.goto(ASSESS);
  await expect(page.getByTestId("step-confirmed")).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(page.getByTestId("step-schedule")).toBeVisible();
  await expect(radios(page).first()).toHaveAttribute("value", "2027-03-05T10:00");
});
