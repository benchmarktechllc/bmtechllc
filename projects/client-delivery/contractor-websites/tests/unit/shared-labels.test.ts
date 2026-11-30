import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatedBadge } from "@/components/shared/SimulatedBadge";
import { SimulatedNotice } from "@/components/shared/SimulatedNotice";
import { FictionalNotice } from "@/components/shared/FictionalNotice";

describe("SimulatedBadge", () => {
  it('renders a span reading "Simulated"', () => {
    const html = renderToStaticMarkup(createElement(SimulatedBadge));
    expect(html).toMatch(/^<span[^>]*>Simulated<\/span>$/);
  });
});

describe("SimulatedNotice", () => {
  const text = "Simulated: nothing was sent or stored outside this browser.";

  it("renders role=status with the exact notice text", () => {
    const html = renderToStaticMarkup(createElement(SimulatedNotice));
    expect(html).toContain('role="status"');
    expect(html).toContain(text);
  });

  it("renders children after the notice", () => {
    const html = renderToStaticMarkup(
      createElement(
        SimulatedNotice,
        null,
        createElement("p", null, "Booked Tue 10:00"),
      ),
    );
    expect(html).toContain(text);
    expect(html).toContain("<p>Booked Tue 10:00</p>");
    expect(html.indexOf(text)).toBeLessThan(html.indexOf("Booked Tue 10:00"));
  });
});

describe("FictionalNotice", () => {
  it("renders the fictional-content statement", () => {
    const html = renderToStaticMarkup(createElement(FictionalNotice));
    expect(html).toContain(
      "All companies, people, projects, reviews and numbers in these demos are fictional.",
    );
  });
});
