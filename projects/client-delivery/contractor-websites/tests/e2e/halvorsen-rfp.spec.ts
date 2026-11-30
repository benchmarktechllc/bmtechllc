import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectNoSeriousA11yViolations } from "./helpers/axe";
import {
  PROJECT_NAME,
  RFP_FORM,
  errorSummary,
  field,
  fillRfp,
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

const REQUIRED = [
  "Company",
  "Contact name",
  "Email",
  "Project name",
  "Sector",
  "Borough",
  "Delivery method",
  "Value band",
  "Scope of work",
];

async function open(page: Page): Promise<Locator> {
  await page.goto("/halvorsen/rfp");
  await expectDemoBanner(page);
  return formReady(page, RFP_FORM);
}

test.describe("halvorsen rfp", () => {
  test("shows a Simulated badge in the form and an attachment hint", async ({
    page,
  }) => {
    const f = await open(page);
    await expectSimulatedBadge(f);
    await expect(
      f.getByText("File names only; nothing is uploaded."),
    ).toBeVisible();
  });

  test("an empty submit lists the 9 required fields in an error summary", async ({
    page,
  }) => {
    const f = await open(page);
    await submitButton(f).click();
    const summary = errorSummary(page);
    await expect(summary).toBeVisible();
    await expect(
      summary.getByRole("heading", { name: "There is a problem" }),
    ).toBeVisible();
    await expect(summary.getByRole("link")).toHaveCount(9);
    await expect(summary).toBeFocused();
    for (const label of REQUIRED) {
      await expect(field(f, label), label).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    }
    await expectSimulatedNoticeAbsent(page);
  });

  test("an error summary link focuses its field", async ({ page }) => {
    const f = await open(page);
    await submitButton(f).click();
    const link = errorSummary(page).getByRole("link").first();
    await expect(link).toHaveAttribute("href", /^#/);
    await link.click();
    await expect(field(f, "Company")).toBeFocused();
  });

  test("a malformed email shows the exact message", async ({ page }) => {
    const f = await open(page);
    await fillRfp(f);
    await field(f, "Email").fill("pm@");
    await submitButton(f).click();
    await expect(
      f.getByText("Enter an email address like name@company.com").first(),
    ).toBeVisible();
    await expect(field(f, "Email")).toHaveAttribute("aria-invalid", "true");
  });

  test("a short scope shows the exact message", async ({ page }) => {
    const f = await open(page);
    await fillRfp(f);
    await field(f, "Scope of work").fill("Too short");
    await submitButton(f).click();
    await expect(
      f.getByText("Describe the scope in at least 20 characters").first(),
    ).toBeVisible();
  });

  test("lists attached file names and removes one", async ({ page }) => {
    const f = await open(page);
    await field(f, "Attachments").setInputFiles(
      pdfFiles(["drawings.pdf", "budget.pdf"]),
    );
    const list = f.getByRole("list", { name: "Attached files" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list).toContainText("drawings.pdf");
    await expect(list).toContainText("budget.pdf");
    await f.getByRole("button", { name: "Remove drawings.pdf" }).click();
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await expect(list).not.toContainText("drawings.pdf");
  });

  test("renders a hostile file name as literal text and runs nothing", async ({
    page,
  }) => {
    const hostile = "<img src=x onerror=alert(1)>.pdf";
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    const f = await open(page);
    await field(f, "Attachments").setInputFiles(pdfFiles([hostile]));
    const list = f.getByRole("list", { name: "Attached files" });
    await expect(list.getByText(hostile, { exact: true })).toBeVisible();
    await expect(list.locator("img")).toHaveCount(0);
    await expect(f.locator("img")).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });

  test("11 files show a limit error and block the submit", async ({ page }) => {
    const f = await open(page);
    await fillRfp(f);
    const names = Array.from({ length: 11 }, (_, i) => `plan-${i + 1}.pdf`);
    await field(f, "Attachments").setInputFiles(pdfFiles(names));
    await submitButton(f).click();
    await expect(f.getByText("Attach up to 10 files").first()).toBeVisible();
    await expect(errorSummary(page)).toBeVisible();
    await expectSimulatedNoticeAbsent(page);
  });

  test("a valid submit ends in a Simulated notice, lists files, resets, sends nothing", async ({
    page,
  }) => {
    const mutations = trackMutations(page);
    const f = await open(page);
    await fillRfp(f);
    await field(f, "Attachments").setInputFiles(
      pdfFiles(["drawings.pdf", "budget.pdf"]),
    );
    await submitButton(f).click();

    await expectSimulatedNotice(page);
    const notice = page.getByRole("status").filter({
      hasText: `RFP for ${PROJECT_NAME} received.`,
    });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("drawings.pdf");
    await expect(notice).toContainText("budget.pdf");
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
    await expect(field(f, "Project name")).toHaveValue("");
    await expect(f.getByRole("list", { name: "Attached files" })).toHaveCount(
      0,
    );
    expect(mutations, "no non-GET requests").toEqual([]);
  });

  test("text inputs use the light color scheme", async ({ page }) => {
    const f = await open(page);
    for (const label of ["Company", "Email", "Scope of work"]) {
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

async function expectSimulatedNoticeAbsent(page: Page): Promise<void> {
  await expect(
    page.getByText(
      "Simulated: nothing was sent or stored outside this browser.",
    ),
  ).toHaveCount(0);
}
