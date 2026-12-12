import { describe, expect, it } from "vitest";
import { isOfficeOpen, localTime } from "../src/clock";
import { firm } from "../src/firm.config";
import { greeting } from "../src/greeting";
import { nameKey, normalizeCallerId, normalizePhone, normalizeStatedPhone } from "../src/phone";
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

  it("rejects numbers whose area code starts with 0 or 1", () => {
    // Demo run 1: a non-US local number was saved as +1 plus its digits.
    expect(normalizePhone("0900000101")).toBeNull();
    expect(normalizePhone("1900000101")).toBeNull();
    expect(normalizePhone("1 090 000 0101")).toBeNull();
    expect(normalizePhone("+10900000101")).toBeNull();
  });

  it("keeps an international caller ID instead of treating it as blocked", () => {
    expect(normalizeCallerId("+442079460101")).toBe("+442079460101");
    expect(normalizeCallerId("+15550100101")).toBe("+15550100101");
    expect(normalizeCallerId(" +442079460103 ")).toBe("+442079460103");
  });

  it("treats a missing, withheld or malformed caller ID as blocked", () => {
    for (const v of [null, "", "anonymous", "+266696687", "+7378742833", "+2562533", "+8656696"])
      expect(normalizeCallerId(v)).toBeNull();
    expect(normalizeCallerId("442079460101")).toBeNull(); // no +
    expect(normalizeCallerId("+0911234567")).toBeNull();
    expect(normalizeCallerId("+1234567")).toBeNull(); // too short
    expect(normalizeCallerId("+10900000101")).toBeNull(); // not a valid US number
  });

  it("accepts a stated number only if it is a US number or the caller ID", () => {
    const intl = "+442079460101";
    expect(normalizeStatedPhone("(202) 555-0101", intl)).toBe("+12025550101");
    expect(normalizeStatedPhone("+44 20 7946 0101", intl)).toBe(intl);
    expect(normalizeStatedPhone("442079460101", intl)).toBe(intl);
    expect(normalizeStatedPhone("0900000101", intl)).toBeNull();
    expect(normalizeStatedPhone("+442079460102", intl)).toBeNull();
    expect(normalizeStatedPhone("+442079460101", null)).toBeNull();
    expect(normalizeStatedPhone("+442079460101", "+266696687")).toBeNull();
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
    expect(parseToolInput("save_intake", { practice_area: "landlord_tenant" }).ok).toBe(true);
    expect(parseToolInput("no_such_tool", {}).ok).toBe(false);
  });
});

describe("prompt", () => {
  it("has no per-call content, so the cached prefix never changes", () => {
    expect(systemPrompt()).toBe(systemPrompt());
    expect(systemPrompt()).toContain("the same question twice in a row");
    expect(systemPrompt()).toContain("the caller ID is the callback number");
    expect(systemPrompt()).not.toMatch(/20\d\d/);
  });

  it("tells the model never to drop a requested callback, and urgent calls use caller ID", () => {
    const p = systemPrompt();
    expect(p).toContain("Never drop a callback the caller asked for");
    expect(p).toContain("the next weekday morning");
    expect(p).toContain("do not ask the caller to confirm it");
  });

  it("lists landlord-tenant as a practice area", () => {
    expect(systemPrompt()).toMatch(/landlord-tenant \([^)]*security deposits/);
  });

  it("allows only the free-consultation sentence as fee talk, and the consultation line only after a booking", () => {
    const prompt = systemPrompt();
    expect(firm.feeStatement).not.toMatch(/go over/i);
    expect(prompt).not.toMatch(/go over any fees/i);
    expect(prompt).toMatch(/Only if book_consultation succeeded on this call, add right after it/);
  });

  it("takes firm text from the config", () => {
    const prompt = systemPrompt();
    expect(prompt).toContain(firm.closingLine);
    expect(prompt).toContain(firm.closingConsultationLine);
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

describe("prompt phone read-back and escalation wording", () => {
  const now = new Date("2026-12-10T15:00:00Z");

  it("gives a US caller ID as spoken digit groups", () => {
    const ctx = callContext({ now, callerNumber: "5550100123" });
    expect(ctx).toContain(
      "Caller ID: +15550100123, read aloud as: five five five, zero one zero, zero one two three.",
    );
  });

  it("gives a non-US caller ID as digit groups and a blocked one none", () => {
    const intl = callContext({ now, callerNumber: "+442071234567" });
    expect(intl).toContain(
      "read aloud as: four four two, zero seven one, two three four, five six seven",
    );
    expect(callContext({ now, callerNumber: null })).not.toContain("read aloud");
  });

  it("requires the whole number read back, not only the last digits", () => {
    const p = systemPrompt();
    expect(p).toContain("read the whole number back");
    expect(p).toContain("never only the last few digits");
    expect(p).not.toMatch(/ends? in|ending in/i);
  });

  it("email: one spell-back, one yes/no question, yes confirms", () => {
    const p = systemPrompt();
    expect(p).toContain("letter-by-letter spell-back of the single best reading");
    expect(p).toContain("one yes/no question");
    expect(p).toContain('Never offer alternatives such as "or is there a ..."');
    expect(p).toContain('("duff", "dought", "that") as "dot"');
    expect(p).toContain("call save_intake with the email at once and never ask again");
    expect(p).toContain("leave the email unsaved and move on");
    expect(p).toContain("same response as save_intake, never a tool call alone");
    expect(p).toContain("Never explain how you understood the caller");
    expect(JSON.stringify(toolDefinitions)).toContain("said yes to that spell-back");
  });

  it("treats wanting to talk to someone as normal intake and bans tool talk", () => {
    const p = systemPrompt();
    expect(p).toContain("Wanting to talk to someone, a lawyer or an attorney");
    expect(p).toContain("never mention tools, flags or urgency labels");
    expect(p).not.toContain("or asks to speak to a person");
  });
});

describe("prompt office days", () => {
  const fri = callContext({ now: new Date("2026-12-11T15:00:00Z"), callerNumber: null });

  it("lists upcoming weekends as closed and weekdays as open", () => {
    expect(fri).toContain("Friday, December 11: open 9 AM to 5 PM");
    expect(fri).toContain("Saturday, December 12: closed");
    expect(fri).toContain("Sunday, December 13: closed");
    expect(fri).toContain("Monday, December 14: open 9 AM to 5 PM");
  });

  it("lists closed dates as closed", () => {
    const dec = callContext({ now: new Date("2026-12-22T15:00:00Z"), callerNumber: null });
    expect(dec).toContain("Thursday, December 24: closed");
    expect(dec).toContain("Friday, December 25: closed");
    expect(dec).toContain("Wednesday, December 23: open");
  });

  it("tells the model to check the day before accepting it", () => {
    const prompt = systemPrompt();
    expect(prompt).toContain("check that day against the open days");
    expect(prompt).toContain("Never say you will schedule, book or arrange");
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
