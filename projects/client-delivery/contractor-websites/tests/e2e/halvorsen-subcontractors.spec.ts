import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import {
  SUB_ATTACHMENTS,
  SUB_FORM,
  errorSummary,
  field,
  fillSubcontractor,
  formReady,
  pdfFiles,
  submitButton,
  trackMutations,
} from "./helpers/forms";
import {
  expectDemoBanner,
  expectSimulatedBadge,
  expectSimulatedNotice,
} from "./helpers/labels";

// Noon UTC keeps the browser-local date at Dec 7 or 8 in every timezone used here.
// Expiry dates below are far from that boundary on purpose.
const NOW = new Date("2026-12-07T12:00:00Z");

async function open(page: Page): Promise<Locator> {
  await page.clock.setFixedTime(NOW);
  await page.goto("/halvorsen/subcontractors");
  await expectDemoBanner(page);
  return formReady(page, SUB_FORM);
}

test.describe("halvorsen subcontractors", () => {
  test("shows a Simulated badge in the form", async ({ page }) => {
    const f = await open(page);
    await expectSimulatedBadge(f);
  });

  test("an empty submit lists all 12 required fields (attachments are optional)", async ({
    page,
  }) => {
    const f = await open(page);
    await submitButton(f).click();
    const summary = errorSummary(page);
    await expect(summary).toBeVisible();
    await expect(summary.getByRole("link")).toHaveCount(12);
    await expect(summary).toBeFocused();
    await expect(field(f, "Company")).toHaveAttribute("aria-invalid", "true");
    await expect(field(f, "Crew size")).toHaveAttribute("aria-invalid", "true");
  });

  test("an insurance expiry in the past is rejected", async ({ page }) => {
    const f = await open(page);
    await fillSubcontractor(f);
    await field(f, "Insurance expiry").fill("2026-12-01");
    await submitButton(f).click();
    await expect(
      f.getByText("Insurance must be valid past today").first(),
    ).toBeVisible();
    await expect(field(f, "Insurance expiry")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  for (const bad of ["0", "501", "abc"]) {
    test(`crew size "${bad}" is rejected`, async ({ page }) => {
      const f = await open(page);
      await fillSubcontractor(f);
      await field(f, "Crew size").fill(bad);
      await submitButton(f).click();
      await expect(errorSummary(page)).toBeVisible();
      await expect(field(f, "Crew size")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });
  }

  test("trades and boroughs are checkbox groups", async ({ page }) => {
    const f = await open(page);
    for (const name of ["Trades", "Boroughs served"]) {
      const group = f.getByRole("group", { name, exact: true });
      expect(await group.getByRole("checkbox").count(), name).toBeGreaterThan(
        1,
      );
    }
  });

  test("lists attached file names as text and removes one", async ({
    page,
  }) => {
    const f = await open(page);
    await field(f, SUB_ATTACHMENTS).setInputFiles(
      pdfFiles(["coi.pdf", "<img src=x onerror=alert(1)>.pdf"]),
    );
    const list = f.getByRole("list", { name: "Attached files" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByText("coi.pdf", { exact: true })).toBeVisible();
    await expect(
      list.getByText("<img src=x onerror=alert(1)>.pdf", { exact: true }),
    ).toBeVisible();
    await expect(f.locator("img")).toHaveCount(0);
    await f.getByRole("button", { name: "Remove coi.pdf" }).click();
    await expect(list.getByRole("listitem")).toHaveCount(1);
  });

  test("11 attachments block the submit with a limit error", async ({
    page,
  }) => {
    const f = await open(page);
    await fillSubcontractor(f);
    const names = Array.from({ length: 11 }, (_, i) => `doc-${i + 1}.pdf`);
    await field(f, SUB_ATTACHMENTS).setInputFiles(pdfFiles(names));
    await submitButton(f).click();
    await expect(f.getByText("Attach up to 10 files").first()).toBeVisible();
    await expect(errorSummary(page)).toBeVisible();
  });

  test("a valid submit with attachments lists the file names in the notice", async ({
    page,
  }) => {
    const mutations = trackMutations(page);
    const f = await open(page);
    await fillSubcontractor(f);
    await field(f, SUB_ATTACHMENTS).setInputFiles(
      pdfFiles(["coi.pdf", "license.pdf"]),
    );
    await submitButton(f).click();
    await expectSimulatedNotice(page);
    const notice = page.getByRole("status").filter({
      hasText: "Simulated: nothing was sent or stored outside this browser.",
    });
    await expect(notice).toContainText("coi.pdf");
    await expect(notice).toContainText("license.pdf");
    await expect(f.getByRole("list", { name: "Attached files" })).toHaveCount(
      0,
    );
    expect(mutations, "no non-GET requests").toEqual([]);
  });

  test("a valid submit ends in a Simulated notice, resets and sends nothing", async ({
    page,
  }) => {
    const mutations = trackMutations(page);
    const f = await open(page);
    await fillSubcontractor(f);
    await submitButton(f).click();

    await expectSimulatedNotice(page);
    const notice = page.getByRole("status").filter({
      hasText: "Simulated: nothing was sent or stored outside this browser.",
    });
    await expect
      .poll(() =>
        notice.evaluate(
          (el) =>
            el === document.activeElement ||
            el.contains(document.activeElement),
        ),
      )
      .toBe(true);
    await expect(errorSummary(page)).toHaveCount(0);
    await expect(field(f, "Company")).toHaveValue("");
    await expect(field(f, "Crew size")).toHaveValue("");
    expect(mutations, "no non-GET requests").toEqual([]);
  });

  test("text inputs use the light color scheme", async ({ page }) => {
    const f = await open(page);
    for (const label of ["Company", "Email", "Crew size"]) {
      await expect(field(f, label), label).toHaveCSS("color-scheme", "light");
    }
  });

  test("the pristine form has no serious or critical a11y violations", async ({
    page,
  }) => {
    await open(page);
    await expectNoSeriousA11yViolations(page);
  });

  test("the error state has no serious or critical a11y violations", async ({
    page,
  }) => {
    const f = await open(page);
    await submitButton(f).click();
    await expect(errorSummary(page)).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });
});
