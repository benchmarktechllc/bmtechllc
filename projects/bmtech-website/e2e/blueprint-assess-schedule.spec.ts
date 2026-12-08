import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { assessmentQuestions } from "../src/content";
import { GOALS } from "../src/core/flow";
import { generateSlots, referenceCode, type Slot } from "../src/core/scheduler";
import { STORE_VERSION } from "../src/core/store";
import { formatSlotDate } from "../src/concepts/blueprint/assess/format";

/*
 * SELECTOR CONTRACT for /blueprint/assess/ (Slice 10 part 3: schedule, confirmed). Builds on the part 1 and 2 contracts
 * (store-driven steps, step-<name> testids, h2 focus + live-region on step change, "Clear my data", storage notice).
 *
 * Result (step-result): new button named /^Book/ ("Book a consultation") goes to step-schedule.
 *
 * Schedule (step-schedule, h2 "Schedule", focused on arrival):
 *   - 30 native radios (role radio) inside step-schedule, ONE name (one group), in slot order. Each radio's
 *     value attribute is the slot id (YYYY-MM-DDTHH:MM). Radio accessible name contains the time (HH:MM);
 *     unavailable slots (indexes 3, 7, 11, ...) are `disabled` and their accessible name contains "unavailable".
 *   - Grouped by day: 10 headings of level 3 inside step-schedule, text exactly formatSlotDate(date), in order.
 *   - Visible text "(unavailable)" next to each unavailable slot (7 in total); text "local time, simulated" visible.
 *   - Button "Confirm slot". With no radio checked it does NOT leave the step and shows data-testid="schedule-error"
 *     (role alert); focus moves into schedule-error or onto a radio.
 *   - Button /^Back/ returns to step-result (answers kept).
 *   - Slot times are wall-clock from the injected/fixed clock (page.clock.setFixedTime, timezoneId UTC).
 *   - The chosen slot is stored on confirm in bmtech:blueprint:slot as { slotId, referenceCode }.
 *
 * Confirmed (step-confirmed, h2 "Confirmed", focused, live-region announces "Confirmed"):
 *   - data-testid="confirmation-slot": contains formatSlotDate(date) and the time.
 *   - data-testid="confirmation-reference": exact text SIM-XXXXXX === core referenceCode(slotId).
 *   - a [data-simulated] badge inside step-confirmed; visible text matching /nothing left this device/i.
 *   - Button "Clear my data" (the global one) resets the flow to step-roi with ROI defaults.
 *   - Reload on confirmed resumes confirmed if the stored slot is still generated and available for the clock;
 *     otherwise (clock moved, unavailable or unknown id) it shows step-schedule.
 *
 * Nothing is sent anywhere: every request is same-origin GET (also enforced by the fixture guard).
 */

const ASSESS = "blueprint/assess/";
const KEY = (n: string) => `bmtech:blueprint:${n}`;
const CR_ROI_KEY = "bmtech:control-room:roi";
const OTHER_KEY = "unrelated:key";

// Wednesday and Friday, 09:00 UTC. generateSlots reads local getters; the file pins timezoneId to UTC.
const WED = new Date("2027-03-03T09:00:00");
const FRI = new Date("2027-03-05T09:00:00");
const slotsFor = (d: Date): Slot[] =>
  generateSlots(() => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0));
const WED_SLOTS = slotsFor(WED);
const FRI_SLOTS = slotsFor(FRI);

test.use({ timezoneId: "UTC" });

const INTAKE = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: "11-50",
  goal: GOALS[0],
} as const;
const answerFor = (i: number) => (i * 3 + 1) % 4;
const mixed = Object.fromEntries(assessmentQuestions.map((q, i) => [q.id, answerFor(i)]));

const step = (page: Page, s: string) => page.getByTestId(`step-${s}`);
const sel = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const radios = (page: Page) => step(page, "schedule").getByRole("radio");
const btn = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

async function openAt(page: Page, now: Date, s = "roi") {
  await page.clock.setFixedTime(now);
  await page.goto(ASSESS);
  await expect(step(page, s)).toBeVisible();
}

async function answerAll(page: Page) {
  for (const [i, q] of assessmentQuestions.entries()) {
    await page.getByTestId(`q-${q.id}`).getByRole("radio").nth(answerFor(i)).check();
  }
}

/** ROI -> result by mouse. */
async function toResult(page: Page, now: Date) {
  await openAt(page, now);
  await step(page, "roi")
    .getByRole("button", { name: /^Continue/ })
    .click();
  await sel(page, "Industry").selectOption(INTAKE.industryId);
  await sel(page, "Function").selectOption(INTAKE.functionId);
  await sel(page, "Team size").selectOption(INTAKE.teamSize);
  await sel(page, "Goal").selectOption(INTAKE.goal);
  await btn(page, "Continue to assessment").click();
  await expect(step(page, "assessment")).toBeVisible();
  await answerAll(page);
  await btn(page, "See my result").click();
  await expect(step(page, "result")).toBeVisible();
}

async function toSchedule(page: Page, now: Date) {
  await toResult(page, now);
  await btn(page, /^Book/).click();
  await expect(step(page, "schedule")).toBeVisible();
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

const seed = (page: Page, entries: Record<string, unknown>, raw: Record<string, string> = {}) =>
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

const doneState = (step: string, slotId: string | null, extra: Record<string, unknown> = {}) => ({
  [KEY("step")]: step,
  [KEY("intake")]: INTAKE,
  [KEY("answers")]: mixed,
  [KEY("slot")]: slotId ? { slotId, referenceCode: referenceCode(slotId) } : null,
  ...extra,
});

const firstAvailable = (slots: Slot[]) => slots.find((s) => s.available)!;

async function expectConfirmed(page: Page, slot: Slot) {
  await expect(step(page, "confirmed")).toBeVisible();
  await expect(page.getByTestId("confirmation-reference")).toHaveText(referenceCode(slot.id));
  await expect(page.getByTestId("confirmation-slot")).toContainText(formatSlotDate(slot.date));
  await expect(page.getByTestId("confirmation-slot")).toContainText(slot.time);
}

/** Press Tab until `target` has focus (keyboard-only reach), failing if not reached within `max` presses. */
async function tabTo(page: Page, target: Locator, what: string, max = 80) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((e) => e === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`${what} not reachable by Tab within ${max} presses`);
}

test.describe("slots follow the clock", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Wednesday: 30 radios in one group, first slot is Thursday, 3,7,11... disabled", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    expect(WED_SLOTS[0]!.id).toBe("2027-03-04T10:00");
    await expect(heading(page, "Schedule")).toBeFocused();
    await expect(radios(page)).toHaveCount(30);
    const names = [
      ...new Set(
        await radios(page).evaluateAll((rs) => rs.map((r) => (r as HTMLInputElement).name)),
      ),
    ];
    expect(names.length, "one radio group").toBe(1);
    expect(names[0]).not.toBe("");
    for (const s of WED_SLOTS) {
      const r = radios(page).nth(s.index);
      await expect(r).toHaveAttribute("value", s.id);
      if (s.available) await expect(r).toBeEnabled();
      else {
        await expect(r).toBeDisabled();
        await expect(r).toHaveAccessibleName(/unavailable/i);
      }
    }
    const disabledIdx = await radios(page).evaluateAll((rs) =>
      rs.flatMap((r, i) => ((r as HTMLInputElement).disabled ? [i] : [])),
    );
    expect(disabledIdx).toEqual([3, 7, 11, 15, 19, 23, 27]);
    await expect(step(page, "schedule").getByText("(unavailable)")).toHaveCount(7);
    await expect(
      step(page, "schedule")
        .getByText(/local time, simulated/i)
        .first(),
    ).toBeVisible();
    const days = [...new Set(WED_SLOTS.map((s) => s.date))].map(formatSlotDate);
    expect(days).toHaveLength(10);
    await expect(step(page, "schedule").getByRole("heading", { level: 3 })).toHaveText(days);
  });

  test("Friday: weekend skipped, first slot is Monday", async ({ page }) => {
    await toSchedule(page, FRI);
    expect(FRI_SLOTS[0]!.id).toBe("2027-03-08T10:00");
    await expect(radios(page)).toHaveCount(30);
    await expect(radios(page).first()).toHaveAttribute("value", "2027-03-08T10:00");
    const days = [...new Set(FRI_SLOTS.map((s) => s.date))].map(formatSlotDate);
    await expect(step(page, "schedule").getByRole("heading", { level: 3 })).toHaveText(days);
    for (const d of days) expect(d).not.toMatch(/Saturday|Sunday/);
    await expect(step(page, "schedule").getByText(/Saturday|Sunday/)).toHaveCount(0);
  });

  test("a disabled slot cannot be selected; confirm without a choice is blocked", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    const disabled = radios(page).nth(3);
    await disabled.click({ force: true });
    await expect(disabled).not.toBeChecked();
    expect(
      await radios(page).evaluateAll(
        (rs) => rs.filter((r) => (r as HTMLInputElement).checked).length,
      ),
    ).toBe(0);

    await btn(page, "Confirm slot").click();
    await expect(step(page, "schedule")).toBeVisible();
    await expect(step(page, "confirmed")).toHaveCount(0);
    const err = page.getByTestId("schedule-error");
    await expect(err).toBeVisible();
    await expect(err).toHaveAttribute("role", "alert");
    const focusOk = await page.evaluate(
      () =>
        !!document.activeElement?.closest('[data-testid="schedule-error"]') ||
        (document.activeElement as HTMLInputElement | null)?.type === "radio",
    );
    expect(focusOk, "focus moves to the error or a radio").toBe(true);
    await expectNoSeriousAxe(page);
  });

  test("Back returns to the result with answers kept; Book returns to schedule", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    await btn(page, /^Back/).click();
    await expect(step(page, "result")).toBeVisible();
    await expect(page.getByTestId("result-score")).toBeVisible();
    await btn(page, /^Book/).click();
    await expect(step(page, "schedule")).toBeVisible();
  });

  test("axe and overflow on the schedule step", async ({ page }) => {
    await toSchedule(page, WED);
    await radios(page).first().check();
    await noHorizontalOverflow(page);
    await expectNoSeriousAxe(page);
  });
});

test.describe("confirmation", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("confirm shows deterministic reference, slot, badge and local-only statement; survives reload", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    const pick = WED_SLOTS[4]!; // index 4: second day, 10:00
    expect(pick.available).toBe(true);
    await radios(page).nth(pick.index).check();
    await btn(page, "Confirm slot").click();
    await expectConfirmed(page, pick);
    await expect(heading(page, "Confirmed")).toBeFocused();
    await expect(page.getByTestId("live-region")).toContainText("Confirmed");
    await expect(page.getByTestId("confirmation-reference")).toHaveText(
      /^SIM-[0-9A-HJKMNP-TV-Z]{6}$/,
    );
    await expect(step(page, "confirmed").locator("[data-simulated]").first()).toBeVisible();
    await expect(step(page, "confirmed").getByText(/nothing left this device/i)).toBeVisible();
    await expect(btn(page, "Clear my data")).toBeVisible();
    await expectNoSeriousAxe(page);

    await page.reload();
    await expectConfirmed(page, pick);
    // Same slot, same code, in a fresh page load.
    await expect(heading(page, "Confirmed")).not.toBeFocused();
  });

  test("seeded confirmed state resumes on confirmed", async ({ page }) => {
    const pick = firstAvailable(WED_SLOTS);
    await seed(page, doneState("confirmed", pick.id));
    await openAt(page, WED, "confirmed");
    await expectConfirmed(page, pick);
  });

  test("a stored slot no longer generated (clock moved) falls back to schedule", async ({
    page,
  }) => {
    // Slot is valid for Wednesday 2027-03-03 but the page clock is a week later.
    const stale = firstAvailable(WED_SLOTS);
    const later = new Date("2027-03-17T09:00:00");
    expect(slotsFor(later).some((s) => s.id === stale.id)).toBe(false);
    await seed(page, doneState("confirmed", stale.id));
    await openAt(page, later, "schedule");
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(radios(page)).toHaveCount(30);
    await expect(radios(page).first()).toHaveAttribute("value", slotsFor(later)[0]!.id);
    await expect(radios(page).first()).not.toBeChecked();
  });

  test("a stored slot that is unavailable falls back to schedule", async ({ page }) => {
    const bad = WED_SLOTS[3]!;
    expect(bad.available).toBe(false);
    await seed(page, doneState("confirmed", bad.id));
    await openAt(page, WED, "schedule");
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(radios(page)).toHaveCount(30);
  });

  test("a confirmed step with no slot falls back to schedule", async ({ page }) => {
    await seed(page, doneState("confirmed", null));
    await openAt(page, WED, "schedule");
    await expect(radios(page)).toHaveCount(30);
  });

  test("Clear my data from confirmed resets the flow and both concepts' keys, keeps unrelated keys", async ({
    page,
  }) => {
    const pick = firstAvailable(WED_SLOTS);
    await seed(
      page,
      doneState("confirmed", pick.id, {
        [KEY("roi")]: {
          people: 9,
          hoursPerWeek: 6,
          hourlyCost: 45,
          automationShare: 40,
          implementationCost: 15000,
          monthlyRunCost: 300,
        },
        [CR_ROI_KEY]: { people: 9 },
      }),
      { [OTHER_KEY]: "keep-me" },
    );
    await openAt(page, WED, "confirmed");
    const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
    expect(await keys()).toEqual(
      expect.arrayContaining([KEY("step"), KEY("slot"), CR_ROI_KEY, OTHER_KEY]),
    );

    const live = page.getByTestId("live-region");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await btn(page, "Clear my data").click();
    await expect(live).toContainText("Your data has been cleared.");
    await expect(step(page, "roi")).toBeVisible();
    await expect(sel(page, "People")).toHaveValue("5");
    expect(await keys()).toEqual([OTHER_KEY]);
    expect(await page.evaluate((k) => localStorage.getItem(k), OTHER_KEY)).toBe("keep-me");

    await page.reload();
    await expect(step(page, "roi")).toBeVisible();
    await expect(sel(page, "People")).toHaveValue("5");
    expect(await keys()).toEqual([OTHER_KEY]);
  });

  test("storage unavailable: full flow ROI to confirmed completes in memory", async ({ page }) => {
    await page.addInitScript(() => {
      const deny = () => {
        throw new DOMException("denied", "SecurityError");
      };
      Object.defineProperty(window, "localStorage", {
        value: { getItem: deny, setItem: deny, removeItem: deny, key: deny, length: 0 },
      });
    });
    await toSchedule(page, WED);
    await expect(page.getByText("not saving data")).toBeVisible();
    const pick = firstAvailable(WED_SLOTS);
    await radios(page).nth(pick.index).check();
    await btn(page, "Confirm slot").click();
    await expectConfirmed(page, pick);
    await expect(page.getByText("not saving data")).toBeVisible();
  });
});

const sizes = [
  ["mobile 360x740", { width: 360, height: 740 }],
  ["desktop 1280x800", { width: 1280, height: 800 }],
] as const;

for (const [name, size] of sizes) {
  test.describe(`journeys: ${name}`, () => {
    test.use({ viewport: size });

    test("JOURNEY 3: ROI values change, show results and persist across reload", async ({
      page,
    }) => {
      await openAt(page, WED);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await sel(page, "People").fill("7");
      await expect(page.getByTestId("roi-annualHoursSaved")).toContainText("874");
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
      await page.reload();
      await expect(sel(page, "People")).toHaveValue("7");
      await expect(page.getByTestId("roi-annualHoursSaved")).toContainText("874");
      await step(page, "roi")
        .getByRole("button", { name: /^Continue/ })
        .click();
      await expect(step(page, "intake")).toBeVisible();
    });

    test("JOURNEY 4: ROI, intake, assessment, result, schedule, confirmed; no outbound requests", async ({
      page,
    }) => {
      const requests: { url: string; method: string; body: string | null }[] = [];
      page.on("request", (r) =>
        requests.push({ url: r.url(), method: r.method(), body: r.postData() }),
      );
      await toSchedule(page, WED);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      const pick = firstAvailable(WED_SLOTS);
      await radios(page).nth(pick.index).check();
      await btn(page, "Confirm slot").click();
      await expectConfirmed(page, pick);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);

      const origin = new URL(page.url()).origin;
      expect(
        requests.filter((r) => new URL(r.url).origin !== origin && !/^(data|blob):/.test(r.url)),
      ).toEqual([]);
      expect(requests.filter((r) => r.method !== "GET" || r.body)).toEqual([]);
    });

    test("JOURNEY 4 by keyboard only (Tab, arrows, Space, Enter)", async ({ page }) => {
      await openAt(page, WED);
      await tabTo(
        page,
        step(page, "roi").getByRole("button", { name: /^Continue/ }),
        "ROI Continue",
      );
      await page.keyboard.press("Enter");
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, "Intake")).toBeFocused();

      for (const n of ["Industry", "Function", "Team size", "Goal"]) {
        await tabTo(page, sel(page, n), n, 8);
        await page.keyboard.press("ArrowDown");
        await expect(sel(page, n)).not.toHaveValue("");
      }
      await tabTo(page, btn(page, "Continue to assessment"), "Continue to assessment", 8);
      await page.keyboard.press("Enter");
      await expect(step(page, "assessment")).toBeVisible();

      for (const q of assessmentQuestions) {
        const group = page.getByTestId(`q-${q.id}`).getByRole("radio");
        await tabTo(page, group.first(), `${q.id} group`, 8);
        await page.keyboard.press("Space");
        await expect(group.nth(0)).toBeChecked();
        await page.keyboard.press("ArrowDown");
        await expect(group.nth(1)).toBeChecked();
      }
      await tabTo(page, btn(page, "See my result"), "See my result", 8);
      await page.keyboard.press("Enter");
      await expect(step(page, "result")).toBeVisible();
      await expect(heading(page, "Result")).toBeFocused();

      await tabTo(page, btn(page, /^Book/), "Book a consultation", 40);
      await page.keyboard.press("Enter");
      await expect(step(page, "schedule")).toBeVisible();
      await expect(heading(page, "Schedule")).toBeFocused();

      // Tab into the radio group, arrow past slots 0..2 and over the disabled slot 3 (skipped by the browser).
      await tabTo(page, radios(page).first(), "slot group", 8);
      await page.keyboard.press("ArrowDown"); // slot 1
      await page.keyboard.press("ArrowDown"); // slot 2
      await page.keyboard.press("ArrowDown"); // skips disabled slot 3 -> slot 4
      await expect(radios(page).nth(4)).toBeChecked();
      await expect(radios(page).nth(3)).not.toBeChecked();
      await page.keyboard.press("ArrowUp"); // back over the disabled slot -> slot 2
      await expect(radios(page).nth(2)).toBeChecked();
      await page.keyboard.press("Space");
      await tabTo(page, btn(page, "Confirm slot"), "Confirm slot", 8);
      await page.keyboard.press("Enter");

      const pick = WED_SLOTS[2]!;
      await expectConfirmed(page, pick);
      await expect(heading(page, "Confirmed")).toBeFocused();
    });
  });
}
