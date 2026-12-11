import { describe, expect, it } from "vitest";
import { isOfficeOpen, localTime } from "../src/clock";
import { firm } from "../src/firm.config";
import { greeting } from "../src/greeting";
import { nameKey, normalizePhone } from "../src/phone";
import { callContext, systemPrompt } from "../src/engine/prompt";
import { parseToolInput, toolDefinitions } from "../src/engine/tools";
import { liveModel } from "../src/engine/session";

describe("office hours (America/New_York)", () => {
  it("is open on a weekday morning in winter (EST)", () => {
    expect(isOfficeOpen(new Date("2026-12-10T15:00:00Z"))).toBe(true); // Thu 10:00
  });

  it("is closed before opening and from closing time", () => {
    expect(isOfficeOpen(new Date("2026-12-10T13:59:00Z"))).toBe(false); // 08:59
    expect(isOfficeOpen(new Date("2026-12-10T14:00:00Z"))).toBe(true); // 09:00
    expect(isOfficeOpen(new Date("2026-12-10T22:00:00Z"))).toBe(false); // 17:00
  });

  it("uses daylight time in summer (EDT)", () => {
    expect(isOfficeOpen(new Date("2026-07-01T13:30:00Z"))).toBe(true); // 09:30 EDT
    expect(isOfficeOpen(new Date("2026-07-01T21:30:00Z"))).toBe(false); // 17:30 EDT
  });

  it("is closed at weekends and on closed dates", () => {
    expect(isOfficeOpen(new Date("2026-12-12T15:00:00Z"))).toBe(false); // Saturday
    expect(isOfficeOpen(new Date("2026-12-24T15:00:00Z"))).toBe(false); // Thu, closed date
  });

  it("gives the local date, not the UTC date, late in the evening", () => {
    const t = localTime(new Date("2026-12-11T03:00:00Z")); // Thu 22:00 local
    expect(t.date).toBe("2026-12-10");
    expect(t.weekday).toBe(4);
    expect(t.spoken).toContain("Thursday, December 10, 2026");
  });
});

describe("phone and name matching", () => {
  it("normalises US numbers to E.164", () => {
    expect(normalizePhone("(555) 010-0101")).toBe("+15550100101");
    expect(normalizePhone("1 555 010 0101")).toBe("+15550100101");
    expect(normalizePhone("+15550100101")).toBe("+15550100101");
    expect(normalizePhone("0101")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });

  it("compares names case-insensitively, ignoring extra spaces", () => {
    expect(nameKey("  Dana   WHITFIELD ")).toBe(nameKey("dana whitfield"));
  });
});

describe("tool list", () => {
  it("declares every tool from the start, in a fixed order", () => {
    expect(toolDefinitions.map((t) => t.name)).toEqual([
      "save_intake",
      "get_available_slots",
      "book_consultation",
      "schedule_callback",
      "escalate_to_human",
      "record_consent_objection",
      "end_call",
    ]);
  });

  it("marks every tool strict with a closed schema", () => {
    for (const tool of toolDefinitions) {
      expect(tool.strict).toBe(true);
      expect(tool.input_schema.type).toBe("object");
      expect(tool.input_schema).toMatchObject({ additionalProperties: false });
      expect(Array.isArray(tool.input_schema.required)).toBe(true);
      expect(tool.input_schema).not.toHaveProperty("$schema");
    }
  });

  it("is byte-identical each time it is serialised", () => {
    expect(JSON.stringify(toolDefinitions)).toBe(JSON.stringify(toolDefinitions));
  });

  it("validates tool input", () => {
    expect(parseToolInput("save_intake", { name: "A" }).ok).toBe(true);
    expect(parseToolInput("save_intake", { practice_area: "tax" }).ok).toBe(false);
    expect(parseToolInput("save_intake", { extra: 1 }).ok).toBe(false);
    expect(parseToolInput("no_such_tool", {}).ok).toBe(false);
  });
});

describe("prompt", () => {
  it("has no per-call content, so the cached prefix never changes", () => {
    expect(systemPrompt()).toBe(systemPrompt());
    expect(systemPrompt()).not.toMatch(/20\d\d/);
  });

  it("takes firm text from the config", () => {
    const prompt = systemPrompt();
    expect(prompt).toContain(firm.closingLine);
    expect(prompt).toContain(firm.feeStatement);
    expect(prompt).toContain(firm.consentObjectionReply);
    expect(prompt).toContain(greeting());
  });

  it("says the transcript is 'not saved', never 'not processed'", () => {
    expect(firm.consentObjectionReply).toContain("not saved");
    expect(firm.consentObjectionReply).not.toMatch(/not processed/i);
  });

  it("puts time, office status and caller ID in the call context", () => {
    const open = callContext({ now: new Date("2026-12-10T15:00:00Z"), callerNumber: "5550100101" });
    expect(open).toContain("Thursday, December 10, 2026");
    expect(open).toContain("open right now");
    expect(open).toContain("+15550100101");
    const closed = callContext({ now: new Date("2026-12-13T01:00:00Z"), callerNumber: null });
    expect(closed).toContain("closed right now");
    expect(closed).toContain("blocked");
  });
});

describe("live-turn models", () => {
  it("offers Sonnet and Haiku with thinking off at low effort, and not Opus", () => {
    expect(liveModel("sonnet")).toMatchObject({
      model: "claude-sonnet-5-5",
      thinking: { type: "between_tools" },
      effort: "low",
    });
    expect(liveModel("haiku")).toMatchObject({
      model: "claude-haiku-5-5",
      thinking: { type: "disabled" },
      effort: "low",
    });
    expect(() => liveModel("opus")).toThrow(/Unknown model/);
  });
});
