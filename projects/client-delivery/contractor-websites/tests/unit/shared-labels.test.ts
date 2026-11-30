import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatedBadge } from "@/components/shared/SimulatedBadge";
import {
  SimulatedNotice,
  SimulatedNoticeRegion,
} from "@/components/shared/SimulatedNotice";
import { FictionalNotice } from "@/components/shared/FictionalNotice";

// DemoForm and AttachmentField are imported lazily so a missing component fails only its own tests.
const loadDemoForm = async () =>
  (await import("@/components/shared/DemoForm")).DemoForm;
const loadAttachmentField = async () =>
  (await import("@/components/shared/AttachmentField")).AttachmentField;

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

describe("DemoForm", () => {
  const render = async () =>
    renderToStaticMarkup(
      createElement(
        await loadDemoForm(),
        { name: "Request for proposal", onSubmit: () => {}, errors: [] },
        createElement("p", null, "body"),
      ),
    );

  it("is a named, non-native-validating form with a Simulated badge", async () => {
    const html = await render();
    expect(html).toContain('aria-label="Request for proposal"');
    expect(html).toMatch(/novalidate/i);
    expect(html).toContain(">Simulated<");
    expect(html).toContain("<p>body</p>");
  });

  it("keeps a persistent polite status region", async () => {
    const html = await render();
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("shows an error summary only when there are errors", async () => {
    expect(await render()).not.toContain("There is a problem");
    const html = renderToStaticMarkup(
      createElement(
        await loadDemoForm(),
        {
          name: "Request for proposal",
          onSubmit: () => {},
          errors: [{ id: "company", message: "Enter a company name" }],
        },
        null,
      ),
    );
    expect(html).toContain("There is a problem");
    expect(html).toContain('href="#company"');
    expect(html).toContain("Enter a company name");
  });
});

describe("AttachmentField", () => {
  const render = async (value: { name: string; size: number }[]) =>
    renderToStaticMarkup(
      createElement(await loadAttachmentField(), {
        id: "attachments",
        label: "Attachments",
        value,
        onChange: () => {},
      }),
    );

  it("carries a Simulated badge and says nothing is uploaded", async () => {
    const html = await render([]);
    expect(html).toContain("Simulated");
    expect(html).toContain("nothing is uploaded");
    expect(html).toContain("multiple");
  });

  it("renders attached file names as escaped text, never as markup", async () => {
    const html = await render([
      { name: "<img src=x onerror=alert(1)>.pdf", size: 12 },
    ]);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;.pdf");
    expect(html).toContain("Attached files");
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
