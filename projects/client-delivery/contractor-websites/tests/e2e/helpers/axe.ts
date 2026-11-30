import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export interface AxeOptions {
  /** CSS selectors to restrict the scan to. */
  include?: string[];
  /** Axe rule ids to disable (justify in the calling test). */
  disableRules?: string[];
}

/** Fails on serious or critical WCAG 2.0/2.1 A/AA violations. */
export async function expectNoSeriousA11yViolations(
  page: Page,
  opts: AxeOptions = {},
): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
  ]);
  for (const sel of opts.include ?? []) builder = builder.include(sel);
  if (opts.disableRules?.length)
    builder = builder.disableRules(opts.disableRules);

  const results = await builder.analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  const message = serious
    .map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    )
    .join("\n");
  expect(serious, `serious/critical a11y violations:\n${message}`).toEqual([]);
}
