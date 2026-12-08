import { describe, expect, it } from "vitest";
import { agents } from "../../src/content";
import { controlRoomNav } from "../../src/concepts/control-room/nav";
import {
  buildCommands,
  detectMac,
  filterCommands,
  isPaletteShortcut,
} from "../../src/concepts/control-room/palette";

const ev = (
  o: Partial<{
    key: string;
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
  }>,
) => ({
  key: "k",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...o,
});

describe("isPaletteShortcut", () => {
  it("mac: Cmd+K opens, Ctrl+K does not", () => {
    expect(isPaletteShortcut(ev({ metaKey: true }), true)).toBe(true);
    expect(isPaletteShortcut(ev({ ctrlKey: true }), true)).toBe(false);
  });
  it("non-mac: Ctrl+K opens, Cmd+K does not", () => {
    expect(isPaletteShortcut(ev({ ctrlKey: true }), false)).toBe(true);
    expect(isPaletteShortcut(ev({ metaKey: true }), false)).toBe(false);
  });
  it("accepts an upper-case K", () => {
    expect(isPaletteShortcut(ev({ ctrlKey: true, key: "K" }), false)).toBe(true);
  });
  it("ignores other keys and a bare K", () => {
    expect(isPaletteShortcut(ev({ ctrlKey: true, key: "j" }), false)).toBe(false);
    expect(isPaletteShortcut(ev({}), false)).toBe(false);
    expect(isPaletteShortcut(ev({}), true)).toBe(false);
  });
});

describe("detectMac", () => {
  it("is true for Macintosh user agents", () => {
    expect(
      detectMac("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Safari/537.36"),
    ).toBe(true);
  });
  it("is false for Linux and Windows", () => {
    expect(detectMac("Mozilla/5.0 (X11; Linux x86_64) Chrome/120")).toBe(false);
    expect(detectMac("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120")).toBe(false);
  });
  it("is false for empty or undefined input", () => {
    expect(detectMac("")).toBe(false);
    expect(detectMac(undefined)).toBe(false);
  });
});

describe("buildCommands", () => {
  const cmds = buildCommands(controlRoomNav, agents);
  it("has Navigate then Agents groups", () => {
    const groups = [...new Set(cmds.map((c) => c.group))];
    expect(groups).toEqual(["Navigate", "Agents"]);
  });
  it("lists every nav item and every agent", () => {
    expect(cmds.filter((c) => c.group === "Navigate")).toHaveLength(controlRoomNav.length);
    expect(cmds.filter((c) => c.group === "Agents")).toHaveLength(agents.length);
  });
  it("has unique ids and non-empty labels", () => {
    expect(new Set(cmds.map((c) => c.id)).size).toBe(cmds.length);
    for (const c of cmds) expect(c.label.trim()).not.toBe("");
  });
  it("agent commands link to the agent detail route", () => {
    const lq = cmds.find((c) => c.label === "Lead Qualifier");
    expect(lq?.href.replace(/\/+$/, "")).toBe("/control-room/agents/lead-qualifier");
    expect(lq?.group).toBe("Agents");
  });
  it("navigate commands reuse nav hrefs", () => {
    const hrefs = cmds.filter((c) => c.group === "Navigate").map((c) => c.href);
    expect(hrefs).toEqual(controlRoomNav.map((n) => n.href));
  });
});

describe("filterCommands", () => {
  const cmds = buildCommands(controlRoomNav, agents);
  it("returns everything for an empty or blank query", () => {
    expect(filterCommands(cmds, "")).toEqual(cmds);
    expect(filterCommands(cmds, "   ")).toEqual(cmds);
  });
  it("is case-insensitive", () => {
    expect(filterCommands(cmds, "LEAD qual").map((c) => c.label)).toContain("Lead Qualifier");
  });
  it("requires all terms, in any order", () => {
    const r = filterCommands(cmds, "qualifier lead").map((c) => c.label);
    expect(r).toContain("Lead Qualifier");
    expect(filterCommands(cmds, "lead zzzz")).toEqual([]);
  });
  it("keeps the original order", () => {
    const r = filterCommands(cmds, "e");
    expect(r).toEqual(cmds.filter((c) => r.includes(c)));
  });
  it("returns [] when nothing matches", () => {
    expect(filterCommands(cmds, "no-such-thing-xyz")).toEqual([]);
  });
  it("does not treat the query as a regex", () => {
    expect(filterCommands(cmds, ".*")).toEqual([]);
    expect(() => filterCommands(cmds, "(")).not.toThrow();
  });
});
