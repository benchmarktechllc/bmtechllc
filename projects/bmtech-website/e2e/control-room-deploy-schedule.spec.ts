import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { assessmentQuestions } from "../src/content";
import { generateSlots, referenceCode, type Slot } from "../src/core/scheduler";
import { formatSlotDate } from "../src/core/format";
import {
  BP_ROI_KEY,
  DEPLOY,
  KEY,
  OTHER_KEY,
  TITLES,
  WORDING,
  announcement,
  btn,
  clearBtn,
  doneState,
  expectNoSeriousAxe,
  heading,
  mixed,
  noHorizontalOverflow,
  openAt,
  radios,
  seed,
  sel,
  sizes,
  step,
  tabTo,
  toSchedule,
} from "./control-room-deploy-helpers";

/*
 * Slice 14 part 3: deployment window and queued confirmation. Contract: control-room-deploy-helpers.ts plus the
 * Blueprint schedule contract (30 radios in one group, value = slot id, 3,7,11... disabled, h3 per day,
 * "(unavailable)", "local time, simulated", schedule-error, confirmation-slot, confirmation-reference).
 * formatSlotDate is imported from the Blueprint assess/format.ts (pure date formatter; tests may import it). The
 * Control Room page must render dates identically (same strings).
 */

test.use({ timezoneId: "UTC" });

const WED = new Date("2027-03-03T09:00:00");
const FRI = new Date("2027-03-05T09:00:00");
const slotsFor = (d: Date): Slot[] =>
  generateSlots(() => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0));
const WED_SLOTS = slotsFor(WED);
const FRI_SLOTS = slotsFor(FRI);
const firstAvailable = (slots: Slot[]) => slots.find((s) => s.available)!;

async function expectConfirmed(page: Page, slot: Slot) {
  await expect(step(page, "confirmed")).toBeVisible();
  await expect(page.getByTestId("confirmation-reference")).toHaveText(referenceCode(slot.id));
  await expect(page.getByTestId("confirmation-slot")).toContainText(formatSlotDate(slot.date));
  await expect(page.getByTestId("confirmation-slot")).toContainText(slot.time);
}

test.describe("slots follow the clock", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Wednesday: 30 radios in one group, first slot is Thursday, 3,7,11... disabled", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    expect(WED_SLOTS[0]!.id).toBe("2027-03-04T10:00");
    await expect(heading(page, TITLES.schedule)).toBeFocused();
    await expect(page.getByTestId("live-region")).toContainText(announcement("schedule"));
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

    await btn(page, WORDING.confirm).click();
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

  test("Back returns to the report with answers kept; Book returns to the window", async ({
    page,
  }) => {
    await toSchedule(page, WED);
    await btn(page, WORDING.back).click();
    await expect(step(page, "result")).toBeVisible();
    await expect(page.getByTestId("result-score")).toBeVisible();
    await btn(page, WORDING.book).click();
    await expect(step(page, "schedule")).toBeVisible();
  });

  test("axe and overflow on the deployment window step", async ({ page }) => {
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
    const pick = WED_SLOTS[4]!;
    expect(pick.available).toBe(true);
    await radios(page).nth(pick.index).check();
    await btn(page, WORDING.confirm).click();
    await expectConfirmed(page, pick);
    await expect(heading(page, TITLES.confirmed)).toBeFocused();
    await expect(page.getByTestId("live-region")).toContainText(announcement("confirmed"));
    await expect(page.getByTestId("confirmation-reference")).toHaveText(
      /^SIM-[0-9A-HJKMNP-TV-Z]{6}$/,
    );
    await expect(step(page, "confirmed").locator("[data-simulated]").first()).toBeVisible();
    await expect(step(page, "confirmed").getByText(/nothing left this device/i)).toBeVisible();
    await expect(clearBtn(page)).toBeVisible();
    await expect
      .poll(() => page.evaluate((k) => localStorage.getItem(k), KEY("slot")))
      .toContain(referenceCode(pick.id));
    await expectNoSeriousAxe(page);

    await page.reload();
    await expectConfirmed(page, pick);
    await expect(heading(page, TITLES.confirmed)).not.toBeFocused();
  });

  test("seeded queued state resumes on the confirmation", async ({ page }) => {
    const pick = firstAvailable(WED_SLOTS);
    await seed(page, doneState("confirmed", pick.id));
    await openAt(page, "confirmed", WED);
    await expectConfirmed(page, pick);
  });

  test("a stored slot no longer generated (clock moved) falls back to the window", async ({
    page,
  }) => {
    const stale = firstAvailable(WED_SLOTS);
    const later = new Date("2027-03-17T09:00:00");
    expect(slotsFor(later).some((s) => s.id === stale.id)).toBe(false);
    await seed(page, doneState("confirmed", stale.id));
    await openAt(page, "schedule", later);
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(radios(page)).toHaveCount(30);
    await expect(radios(page).first()).toHaveAttribute("value", slotsFor(later)[0]!.id);
    await expect(radios(page).first()).not.toBeChecked();
  });

  test("a stored slot that is unavailable falls back to the window", async ({ page }) => {
    const bad = WED_SLOTS[3]!;
    expect(bad.available).toBe(false);
    await seed(page, doneState("confirmed", bad.id));
    await openAt(page, "schedule", WED);
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(radios(page)).toHaveCount(30);
  });

  test("a queued step with no slot falls back to the window", async ({ page }) => {
    await seed(page, doneState("confirmed", null));
    await openAt(page, "schedule", WED);
    await expect(radios(page)).toHaveCount(30);
  });

  test("a vanished slot (unknown id) falls back to the window", async ({ page }) => {
    await seed(page, doneState("confirmed", "2020-01-01T10:00"));
    await openAt(page, "schedule", WED);
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(radios(page).first()).not.toBeChecked();
  });

  test("Clear my data from the queued step resets both concepts' keys, keeps unrelated keys", async ({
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
        [BP_ROI_KEY]: { people: 9 },
      }),
      { [OTHER_KEY]: "keep-me" },
    );
    await openAt(page, "confirmed", WED);
    const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
    expect(await keys()).toEqual(
      expect.arrayContaining([KEY("step"), KEY("slot"), BP_ROI_KEY, OTHER_KEY]),
    );
    const live = page.getByTestId("live-region");
    await clearBtn(page).click();
    await expect(live).toContainText("Your data has been cleared.");
    await expect(step(page, "roi")).toBeVisible();
    await expect(sel(page, "People")).toHaveValue("5");
    expect(await keys()).toEqual([OTHER_KEY]);
    await page.reload();
    await expect(step(page, "roi")).toBeVisible();
    expect(await keys()).toEqual([OTHER_KEY]);
  });

  test("a second Clear my data announces again", async ({ page }) => {
    await openAt(page, "roi", WED);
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
  });

  test("persisted downgrade: queued with partial answers resolves to the scan and finishing lands on the report", async ({
    page,
  }) => {
    const lastQ = assessmentQuestions[assessmentQuestions.length - 1]!;
    const partial = Object.fromEntries(Object.entries(mixed).filter(([k]) => k !== lastQ.id));
    const pick = firstAvailable(WED_SLOTS);
    await seed(page, doneState("confirmed", pick.id, { [KEY("answers")]: partial }));
    await openAt(page, "assessment", WED);
    await expect
      .poll(() => page.evaluate((k) => localStorage.getItem(k), KEY("step")))
      .toContain('"assessment"');
    await page.reload();
    await expect(step(page, "assessment")).toBeVisible();
    await page.getByTestId(`q-${lastQ.id}`).getByRole("radio").nth(mixed[lastQ.id]!).check();
    await btn(page, WORDING.toResult).click();
    await expect(step(page, "result")).toBeVisible();
    await expect(step(page, "confirmed")).toHaveCount(0);
    await expect(page.getByTestId("live-region")).toContainText(announcement("result"));
  });

  test("storage unavailable: full flow Impact to queued completes in memory", async ({ page }) => {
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
    await btn(page, WORDING.confirm).click();
    await expectConfirmed(page, pick);
    await expect(page.getByText("not saving data")).toBeVisible();
  });
});

test.describe("local midnight", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const BEFORE = "2027-03-03T23:59:50Z";

  test("window list moves to the next day after local midnight, and not early", async ({
    page,
  }) => {
    await seed(page, doneState("schedule", null));
    await page.clock.install({ time: new Date(BEFORE) });
    await page.goto(DEPLOY);
    await expect(step(page, "schedule")).toBeVisible();
    await expect(radios(page).first()).toHaveAttribute("value", "2027-03-04T10:00");
    await page.clock.runFor(5_000);
    await expect(radios(page).first()).toHaveAttribute("value", "2027-03-04T10:00");
    await page.clock.runFor(10_000);
    await expect(radios(page).first()).toHaveAttribute("value", "2027-03-05T10:00");
    await expect(radios(page)).toHaveCount(30);
  });

  test("queued step drops back to the window when its slot disappears at midnight", async ({
    page,
  }) => {
    await seed(page, doneState("confirmed", "2027-03-04T10:00"));
    await page.clock.install({ time: new Date(BEFORE) });
    await page.goto(DEPLOY);
    await expect(step(page, "confirmed")).toBeVisible();
    await page.clock.runFor(15_000);
    await expect(step(page, "schedule")).toBeVisible();
    await expect(radios(page).first()).toHaveAttribute("value", "2027-03-05T10:00");
  });
});

for (const [name, size] of sizes) {
  test.describe(`journeys: ${name}`, () => {
    test.use({ viewport: size });

    test("JOURNEY 3: ROI values change, show results and persist across reload", async ({
      page,
    }) => {
      await openAt(page, "roi", WED);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await sel(page, "People").fill("7");
      await expect(page.getByTestId("roi-annualHoursSaved")).toContainText("874");
      await noHorizontalOverflow(page);
      await expectNoSeriousAxe(page);
      await page.reload();
      await expect(sel(page, "People")).toHaveValue("7");
      await expect(page.getByTestId("roi-annualHoursSaved")).toContainText("874");
      await btn(page, WORDING.next).click();
      await expect(step(page, "intake")).toBeVisible();
    });

    test("JOURNEY 4: Impact to queued; no outbound or non-GET requests", async ({ page }) => {
      const requests: { url: string; method: string; body: string | null }[] = [];
      page.on("request", (r) =>
        requests.push({ url: r.url(), method: r.method(), body: r.postData() }),
      );
      await toSchedule(page, WED);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await noHorizontalOverflow(page);
      const pick = firstAvailable(WED_SLOTS);
      await radios(page).nth(pick.index).check();
      await btn(page, WORDING.confirm).click();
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
      await openAt(page, "roi", WED);
      await tabTo(page, btn(page, WORDING.next), "ROI Continue");
      await page.keyboard.press("Enter");
      await expect(step(page, "intake")).toBeVisible();
      await expect(heading(page, TITLES.intake)).toBeFocused();

      for (const n of ["Industry", "Function", "Team size", "Goal"]) {
        await tabTo(page, sel(page, n), n, 8);
        await page.keyboard.press("ArrowDown");
        await expect(sel(page, n)).not.toHaveValue("");
      }
      await tabTo(page, btn(page, WORDING.toAssessment), "intake submit", 8);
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
      await tabTo(page, btn(page, WORDING.toResult), "scan submit", 8);
      await page.keyboard.press("Enter");
      await expect(step(page, "result")).toBeVisible();
      await expect(heading(page, TITLES.result)).toBeFocused();

      await tabTo(page, btn(page, WORDING.book), "Book", 40);
      await page.keyboard.press("Enter");
      await expect(step(page, "schedule")).toBeVisible();
      await expect(heading(page, TITLES.schedule)).toBeFocused();

      await tabTo(page, radios(page).first(), "slot group", 8);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown"); // skips disabled slot 3
      await expect(radios(page).nth(4)).toBeChecked();
      await expect(radios(page).nth(3)).not.toBeChecked();
      await page.keyboard.press("ArrowUp");
      await expect(radios(page).nth(2)).toBeChecked();
      await page.keyboard.press("Space");
      await tabTo(page, btn(page, WORDING.confirm), "confirm", 8);
      await page.keyboard.press("Enter");

      await expectConfirmed(page, WED_SLOTS[2]!);
      await expect(heading(page, TITLES.confirmed)).toBeFocused();
    });
  });
}
