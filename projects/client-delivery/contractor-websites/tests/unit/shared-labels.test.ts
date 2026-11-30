import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatedBadge } from "@/components/shared/SimulatedBadge";
import {
  SimulatedNotice,
  SimulatedNoticeRegion,
} from "@/components/shared/SimulatedNotice";
import { FictionalNotice } from "@/components/shared/FictionalNotice";

describe("SimulatedBadge", () => {
  it('renders a span reading "Simulated"', () => {
    const html = renderToStaticMarkup(createElement(SimulatedBadge));
    expect(html).toMatch(/^<span[^>]*>Simulated<\/span>$/);
  });
});

describe("SimulatedNotice", () => {
  const text = "Simulated: nothing was sent or stored outside this browser.";

  it("renders the exact notice text and no role of its own", () => {
    const html = renderToStaticMarkup(createElement(SimulatedNotice));
    expect(html).not.toContain("role=");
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

describe("SimulatedNoticeRegion", () => {
  it("is a persistent polite live region, empty without children", () => {
    const html = renderToStaticMarkup(createElement(SimulatedNoticeRegion));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toMatch(/^<div[^>]*><\/div>$/);
  });

  it("contains the notice when given one", () => {
    const html = renderToStaticMarkup(
      createElement(
        SimulatedNoticeRegion,
        null,
        createElement(SimulatedNotice),
      ),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain(
      "Simulated: nothing was sent or stored outside this browser.",
    );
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
