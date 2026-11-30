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

// UploadPreview and EstimateBreakdown (Slice 3) are imported lazily like the components above.
const loadUploadPreview = async () =>
  (await import("@/components/shared/UploadPreview")).UploadPreview;
const loadEstimateBreakdown = async () =>
  (await import("@/components/shared/EstimateBreakdown")).EstimateBreakdown;

describe("UploadPreview", () => {
  const render = async (
    value: {
      id: string;
      name: string;
      size: number;
      type: string;
      url: string;
    }[],
    error?: string,
  ) =>
    renderToStaticMarkup(
      createElement(await loadUploadPreview(), {
        id: "photos",
        label: "Photos",
        value,
        onChange: () => {},
        error,
      }),
    );

  it("carries a Simulated badge, says nothing is uploaded and accepts images only", async () => {
    const html = await render([]);
    expect(html).toContain(">Simulated<");
    expect(html).toContain("nothing is uploaded");
    expect(html).toContain(
      "JPEG, PNG or WebP, up to 10 MB each, up to 5 photos. Previews stay in this browser; nothing is uploaded.",
    );
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain("multiple");
    expect(html).toContain('type="file"');
  });

  it("renders a preview image with an alt naming the file and a Remove button", async () => {
    const html = await render([
      {
        id: "p1",
        name: "kitchen.png",
        size: 2048,
        type: "image/png",
        url: "blob:http://localhost/abc",
      },
    ]);
    expect(html).toContain('src="blob:http://localhost/abc"');
    expect(html).toContain('alt="Preview of kitchen.png"');
    expect(html).toContain("Remove kitchen.png");
  });

  it("renders file names as escaped text, never as markup", async () => {
    const html = await render([
      {
        id: "p1",
        name: "<img src=x onerror=alert(1)>.png",
        size: 2048,
        type: "image/png",
        url: "blob:http://localhost/abc",
      },
    ]);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;.png");
    // Exactly one <img>: the preview itself.
    expect(html.match(/<img\b/g)).toHaveLength(1);
  });

  it("shows an error message when given one", async () => {
    const html = await render([], "notes.txt is not a JPEG, PNG or WebP image");
    expect(html).toContain("notes.txt is not a JPEG, PNG or WebP image");
  });
});

describe("EstimateBreakdown", () => {
  const result = {
    input: {
      roomType: "primary-bath",
      sqft: 120,
      tier: "premium",
      options: ["heated-floors"],
    },
    lineItems: [
      {
        id: "base",
        label: "Primary bath, 120 sq ft, Premium finish",
        amount: 89100,
      },
      { id: "heated-floors", label: "Heated floors", amount: 3200 },
    ],
    subtotal: 92300,
    low: 81200,
    high: 103400,
    currency: "USD" as const,
  };

  const render = async () =>
    renderToStaticMarkup(
      createElement(await loadEstimateBreakdown(), { result }),
    );

  it("carries a Simulated badge and the illustrative statement", async () => {
    const html = await render();
    expect(html).toContain(">Simulated<");
    expect(html).toContain(
      "Estimate is illustrative: a starting range, not a quote.",
    );
  });

  it("shows the range in a polite live region", async () => {
    const html = await render();
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("$81,200 – $103,400");
  });

  it("lists the line items with their amounts in a labelled list", async () => {
    const html = await render();
    expect(html).toContain('aria-label="Line items"');
    expect(html).toContain("Primary bath, 120 sq ft, Premium finish");
    expect(html).toContain("$89,100");
    expect(html).toContain("Heated floors");
    expect(html).toContain("$3,200");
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
