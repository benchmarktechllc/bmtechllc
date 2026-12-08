import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { articles, caseStudies, credentials } from "../../src/content";
import { IllustrativeLabel } from "../../src/ui/IllustrativeLabel";

const html = (props?: { className?: string }) =>
  renderToStaticMarkup(createElement(IllustrativeLabel, props));

describe("IllustrativeLabel", () => {
  it("renders a span with text Illustrative example and data-illustrative", () => {
    const out = html();
    expect(out).toMatch(/^<span\b/);
    expect(out).toContain(">Illustrative example</span>");
    expect(out).toMatch(/data-illustrative(=""|(?=[\s>]))/);
  });
  it("is unstyled by default", () => {
    const out = html();
    expect(out).not.toContain("class=");
    expect(out).not.toContain("style=");
  });
  it("passes className through", () => {
    expect(html({ className: "foo bar" })).toContain('class="foo bar"');
  });
});

describe("illustrative content", () => {
  const forbidden =
    /^(logo|image|img|imageUrl|logoUrl|client|clientName|customer|customerName|company|testimonial|quote)$/i;
  for (const [name, list] of [
    ["caseStudies", caseStudies],
    ["credentials", credentials],
    ["articles", articles],
  ] as const) {
    it(`every ${name} item is flagged illustrative with no logo, image or client-name field`, () => {
      expect(list.length).toBeGreaterThan(0);
      for (const item of list) {
        expect(item.illustrative).toBe(true);
        for (const key of Object.keys(item)) expect(key).not.toMatch(forbidden);
      }
    });
  }
  it("has the counts the pages rely on", () => {
    expect(caseStudies).toHaveLength(4);
    expect(credentials).toHaveLength(3);
    expect(articles).toHaveLength(6);
  });
});
