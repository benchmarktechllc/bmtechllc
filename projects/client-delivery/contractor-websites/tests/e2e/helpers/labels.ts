import { expect, type Locator, type Page } from "@playwright/test";

/** The guardrail banner every route must render (docs/SPEC.md section 8). */
export async function expectDemoBanner(page: Page): Promise<void> {
  const banner = page.getByRole("region", { name: "Demo banner" });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Fictional company");
  await expect(banner).toContainText("BMTech demo");
  await expect(
    banner.getByRole("link", { name: "Back to showcase" }),
  ).toHaveAttribute("href", "/");
  await expect(
    banner.getByRole("button", { name: "Reset demo" }),
  ).toBeVisible();
}

/** A "Simulated" badge must be visible inside the given widget (page or locator). */
export async function expectSimulatedBadge(
  scope: Page | Locator,
): Promise<void> {
  await expect(
    scope.getByText("Simulated", { exact: true }).first(),
  ).toBeVisible();
}

/** The notice shown after any simulated submit. */
export async function expectSimulatedNotice(page: Page): Promise<void> {
  const notice = page.getByRole("status").filter({
    hasText: "Simulated: nothing was sent or stored outside this browser.",
  });
  await expect(notice).toBeVisible();
}
