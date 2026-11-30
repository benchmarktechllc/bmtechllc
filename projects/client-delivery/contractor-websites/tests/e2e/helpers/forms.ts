import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Label contract for the two Halvorsen forms (builders implement to these):
 *
 * RFP ("Request for proposal"): Company, Contact name, Email, Phone, Project name,
 *   Sector (select), Borough (select), Delivery method (select), Value band (select),
 *   Square footage, Target start (month), Scope of work (textarea), Attachments (file).
 * Subcontractor ("Subcontractor registration"): Company, Contact name, Email, Phone,
 *   Trades (checkbox group), License number, General liability limit (select),
 *   Workers' compensation (select), Insurance expiry (date), Union status (select),
 *   Crew size, Boroughs served (checkbox group), and an optional AttachmentField
 *   "Insurance certificate and licenses" (file input; same behaviour as the RFP
 *   "Attachments": "Attached files" list, "Remove <name>", 10-file limit, names as text).
 * Each form has exactly one `button[type="submit"]`.
 */
export const RFP_FORM = "Request for proposal";
export const SUB_FORM = "Subcontractor registration";

export const form = (page: Page, name: string): Locator =>
  page.getByRole("form", { name });

export const field = (scope: Locator, label: string): Locator =>
  scope.getByLabel(label, { exact: true });

export const submitButton = (scope: Locator): Locator =>
  scope.locator('button[type="submit"]');

export const errorSummary = (page: Page): Locator =>
  page.getByRole("alert").filter({ hasText: "There is a problem" });

/** Waits for hydration: React-controlled inputs are enabled and the banner button is live. */
export async function formReady(page: Page, name: string): Promise<Locator> {
  const f = form(page, name);
  await expect(f).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Demo banner" })
      .getByRole("button", { name: "Reset demo" }),
  ).toBeEnabled();
  return f;
}

export const SUB_ATTACHMENTS = "Insurance certificate and licenses";

export const PROJECT_NAME = "Harbor Test Pavilion";

export async function fillRfp(f: Locator): Promise<void> {
  await field(f, "Company").fill("Northgate Health Partners");
  await field(f, "Contact name").fill("Dana Whitfield");
  await field(f, "Email").fill("dana@northgate.example");
  await field(f, "Project name").fill(PROJECT_NAME);
  await field(f, "Sector").selectOption({ index: 1 });
  await field(f, "Borough").selectOption({ index: 1 });
  await field(f, "Delivery method").selectOption({ index: 1 });
  await field(f, "Value band").selectOption({ index: 1 });
  await field(f, "Scope of work").fill(
    "Ground-up medical pavilion, about 180,000 sq ft, with a phased turnover.",
  );
}

export async function fillSubcontractor(f: Locator): Promise<void> {
  await field(f, "Company").fill("Ironbridge Mechanical");
  await field(f, "Contact name").fill("Priya Raman");
  await field(f, "Email").fill("priya@ironbridge.example");
  await field(f, "Phone").fill("(212) 555-0147");
  await f
    .getByRole("group", { name: "Trades", exact: true })
    .getByRole("checkbox")
    .first()
    .check();
  await field(f, "License number").fill("LIC-2041-77");
  await field(f, "General liability limit").selectOption({ index: 1 });
  await field(f, "Workers' compensation").selectOption({ index: 1 });
  await field(f, "Insurance expiry").fill("2027-06-30");
  await field(f, "Union status").selectOption({ index: 1 });
  await field(f, "Crew size").fill("12");
  await f
    .getByRole("group", { name: "Boroughs served", exact: true })
    .getByRole("checkbox")
    .first()
    .check();
}

/** In-memory file payloads for setInputFiles. */
export function pdfFiles(
  names: string[],
): { name: string; mimeType: string; buffer: Buffer }[] {
  return names.map((name) => ({
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 fake"),
  }));
}

/** Records every non-GET request made after this call. */
export function trackMutations(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (req) => {
    if (req.method() !== "GET" && req.method() !== "HEAD")
      seen.push(`${req.method()} ${req.url()}`);
  });
  return seen;
}
