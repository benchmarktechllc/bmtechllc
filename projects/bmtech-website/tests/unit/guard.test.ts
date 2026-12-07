import { describe, expect, it } from "vitest";
import { isAllowedRequest } from "../../e2e/guard";

const base = "http://127.0.0.1:4173";

describe("e2e network guard decision", () => {
  it.each([
    "http://127.0.0.1:4173/",
    "http://127.0.0.1:4173/_next/static/a.js",
    "data:text/plain;base64,AAAA",
    "blob:http://127.0.0.1:4173/abc",
  ])("allows %s", (url) => {
    expect(isAllowedRequest(url, base)).toBe(true);
  });

  it.each([
    "https://example.com/x.js",
    "http://127.0.0.1:4174/",
    "https://127.0.0.1:4173/",
    "http://localhost:4173/",
    "ws://127.0.0.1:4173/socket",
    "not a url",
  ])("blocks %s", (url) => {
    expect(isAllowedRequest(url, base)).toBe(false);
  });
});
