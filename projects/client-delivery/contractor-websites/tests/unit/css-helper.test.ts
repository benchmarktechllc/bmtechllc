import { describe, expect, it } from "vitest";
import { hue, hueDistance, mixOver, readTokensFromCss } from "./helpers/css";

describe("hue helpers", () => {
  it("hue of the primaries", () => {
    expect(hue("#ff0000")).toBeCloseTo(0, 5);
    expect(hue("#00ff00")).toBeCloseTo(120, 5);
    expect(hue("#0000ff")).toBeCloseTo(240, 5);
  });
  it("hue of a grey is 0", () => {
    expect(hue("#808080")).toBe(0);
  });
  it("hueDistance wraps around 360 and is symmetric", () => {
    expect(hueDistance("#ff0000", "#ff0010")).toBeLessThan(5);
    expect(hueDistance("#ff0000", "#00ffff")).toBeCloseTo(180, 5);
    expect(hueDistance("#00ff00", "#0000ff")).toBeCloseTo(
      hueDistance("#0000ff", "#00ff00"),
      10,
    );
  });
});

describe("mixOver", () => {
  it("100% is the foreground, 0% is the ground", () => {
    expect(mixOver("#22418b", 100, "#ffffff")).toBe("#22418b");
    expect(mixOver("#22418b", 0, "#ffffff")).toBe("#ffffff");
  });
  it("blends channel-wise", () => {
    expect(mixOver("#000000", 50, "#ffffff")).toBe("#808080");
  });
});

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
