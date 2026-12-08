import { describe, expect, it } from "vitest";
import { controlRoomNav, isCurrentPath } from "../../src/concepts/control-room/nav";

const expected = [
  "/control-room",
  "/control-room/agents",
  "/control-room/missions",
  "/control-room/protocol",
  "/control-room/intel",
  "/control-room/deploy",
];
const norm = (h: string) => h.replace(/\/+$/, "");

describe("controlRoomNav", () => {
  it("lists the 6 SPEC section 5 routes in order", () => {
    expect(controlRoomNav.map((n) => norm(n.href))).toEqual(expected);
  });
  it("has unique hrefs and non-empty labels", () => {
    expect(new Set(controlRoomNav.map((n) => n.href)).size).toBe(6);
    for (const n of controlRoomNav) expect(n.label.trim()).not.toBe("");
  });
  it("uses root-relative hrefs without a base path", () => {
    for (const n of controlRoomNav) expect(n.href.startsWith("/control-room")).toBe(true);
  });
  it("marks only deploy as unavailable (Slice 13)", () => {
    for (const n of controlRoomNav) expect(typeof n.available).toBe("boolean");
    expect(controlRoomNav.filter((n) => n.available).map((n) => norm(n.href))).toEqual([
      "/control-room",
      "/control-room/agents",
      "/control-room/missions",
      "/control-room/protocol",
      "/control-room/intel",
    ]);
    expect(controlRoomNav.filter((n) => !n.available).map((n) => norm(n.href))).toEqual([
      "/control-room/deploy",
    ]);
  });
});

describe("isCurrentPath", () => {
  it("is false for null", () => {
    expect(isCurrentPath(null, "/control-room")).toBe(false);
  });
  it("matches exactly, ignoring trailing slashes", () => {
    expect(isCurrentPath("/control-room/", "/control-room")).toBe(true);
    expect(isCurrentPath("/control-room/agents", "/control-room/agents/")).toBe(true);
  });
  it("matches descendants of a section", () => {
    expect(isCurrentPath("/control-room/agents/lead-qualifier/", "/control-room/agents")).toBe(
      true,
    );
  });
  it("home is current only on home, not on every child", () => {
    expect(isCurrentPath("/control-room/agents/", "/control-room")).toBe(false);
  });
  it("does not match a sibling that shares a prefix", () => {
    expect(isCurrentPath("/control-room/agents-x", "/control-room/agents")).toBe(false);
  });
  it("does not match Blueprint paths", () => {
    expect(isCurrentPath("/blueprint/catalog/", "/control-room/agents")).toBe(false);
  });
});
