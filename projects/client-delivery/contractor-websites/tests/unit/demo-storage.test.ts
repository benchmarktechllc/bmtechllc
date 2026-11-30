import { describe, expect, it } from "vitest";
import { demoKey, demoKeysToClear } from "@/lib/demo-storage";

describe("demoKey", () => {
  it("formats demo:<site>:<name>", () => {
    expect(demoKey("vance", "bookings")).toBe("demo:vance:bookings");
    expect(demoKey("cinderwell", "session")).toBe("demo:cinderwell:session");
  });
});

describe("demoKeysToClear", () => {
  const keys = [
    "demo:vance:a",
    "demo:vance:b",
    "demo:halvorsen:a",
    "demo:vancex:a",
    "theme",
    "other",
    "xdemo:vance:a",
  ];

  it("site scope clears only that site's demo keys", () => {
    expect(demoKeysToClear(keys, "vance").sort()).toEqual([
      "demo:vance:a",
      "demo:vance:b",
    ]);
  });

  it("site scope keeps other sites, look-alike prefixes and non-demo keys", () => {
    const cleared = demoKeysToClear(keys, "vance");
    expect(cleared).not.toContain("demo:halvorsen:a");
    expect(cleared).not.toContain("demo:vancex:a");
    expect(cleared).not.toContain("other");
    expect(cleared).not.toContain("xdemo:vance:a");
  });

  it('"all" clears every demo:* key and nothing else', () => {
    expect(demoKeysToClear(keys, "all").sort()).toEqual(
      [
        "demo:halvorsen:a",
        "demo:vance:a",
        "demo:vance:b",
        "demo:vancex:a",
      ].sort(),
    );
  });

  it("returns [] for empty storage", () => {
    expect(demoKeysToClear([], "vance")).toEqual([]);
    expect(demoKeysToClear([], "all")).toEqual([]);
  });

  it("returns [] when nothing matches", () => {
    expect(demoKeysToClear(["theme", "other"], "all")).toEqual([]);
  });
});
