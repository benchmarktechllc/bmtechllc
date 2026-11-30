import { describe, expect, it } from "vitest";
import { readTokensFromCss } from "./helpers/css";

describe("readTokensFromCss", () => {
  it("finds :root directly after @import statements", () => {
    const css =
      '@import "a.css";\n@import "b.css";\n:root {\n  --bg: #fff;\n}\n';
    expect(readTokensFromCss(css, ":root")).toEqual({ "--bg": "#fff" });
  });

  it("matches a selector inside a comma list", () => {
    const css = ':root, [data-theme="x"] { --fg: #000; }';
    expect(readTokensFromCss(css, '[data-theme="x"]')).toEqual({
      "--fg": "#000",
    });
  });

  it("throws when the selector is absent", () => {
    expect(() => readTokensFromCss("html { color: red; }", ":root")).toThrow();
  });
});
