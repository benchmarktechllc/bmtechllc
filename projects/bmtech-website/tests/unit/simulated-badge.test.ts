import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatedBadge } from "../../src/ui/SimulatedBadge";

const html = (props?: { className?: string; label?: string }) =>
  renderToStaticMarkup(createElement(SimulatedBadge, props));

describe("SimulatedBadge", () => {
  it("renders a span with text Simulated and data-simulated", () => {
    const out = html();
    expect(out).toMatch(/^<span\b/);
    expect(out).toContain(">Simulated</span>");
    expect(out).toMatch(/data-simulated(=""|(?=[\s>]))/);
  });
  it("is unstyled by default", () => {
    const out = html();
    expect(out).not.toContain("class=");
    expect(out).not.toContain("style=");
  });
  it("passes className through", () => {
    expect(html({ className: "foo bar" })).toContain('class="foo bar"');
  });
  it("supports a custom label", () => {
    const out = html({ label: "Simulated demo" });
    expect(out).toContain(">Simulated demo</span>");
    expect(out).toContain("data-simulated");
  });
});
