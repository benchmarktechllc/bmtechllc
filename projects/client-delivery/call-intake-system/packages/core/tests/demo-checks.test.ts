import { describe, expect, it } from "vitest";
import type { CallDetail } from "../src/db";
import { firm } from "../src/firm.config";
import { greeting } from "../src/greeting";
import {
  checkDemoCall,
  cleanStreak,
  groupRuns,
  identifyCall,
  type DemoCall,
} from "../scripts/demo-checks";
import type { CallLog } from "../scripts/demo-log";

const at = new Date("2026-12-11T15:00:00Z");
let seq = 0;

function turns(...pairs: [string, string][]): CallDetail["turns"] {
  return [
    { seq: seq++, speaker: "assistant", text: greeting(), createdAt: at },
    ...pairs.flatMap(([caller, reply]) => [
      { seq: seq++, speaker: "caller" as const, text: caller, createdAt: at },
      { seq: seq++, speaker: "assistant" as const, text: reply, createdAt: at },
    ]),
  ];
}

const closing = (first: string): CallDetail["turns"] =>
  turns(["Hi.", first], ["Bye.", firm.closingLine]);

function detail(over: {
  call?: Partial<CallDetail["call"]>;
  lead?: { name: string; email: string; phone?: string } | null;
  summary?: Partial<NonNullable<CallDetail["summary"]>>;
  consultation?: boolean;
  callback?: { window: string; targetRole: string; preferredDate?: string } | null;
  tasks?: { type: string; urgent?: boolean; note?: string }[];
  turns?: CallDetail["turns"];
}): CallDetail {
  return {
    call: {
      id: "c",
      twilioCallSid: "CA1",
      callerNumber: "+15550100100",
      outcome: null,
      transcriptConsent: true,
      practiceArea: null,
      ...over.call,
    } as CallDetail["call"],
    lead:
      over.lead === null || over.lead === undefined
        ? null
        : ({ id: "l", phone: "+15550100100", ...over.lead } as CallDetail["lead"]),
    summary: {
      status: "done",
      partial: false,
      need: "x",
      urgency: "medium",
      keyFacts: [],
      nextStep: "x",
      disagreements: [],
      ...over.summary,
    },
    consultation: over.consultation ? { startsAt: at, endsAt: at, attorney: 1 } : null,
    callback: over.callback
      ? ({ preferredDate: "2026-12-14", ...over.callback } as CallDetail["callback"])
      : null,
    tasks: (over.tasks ?? []).map((t, i) => ({
      id: String(i),
      type: t.type as CallDetail["tasks"][number]["type"],
      urgent: t.urgent ?? false,
      status: "open",
      note: t.note ?? null,
      createdAt: at,
      doneAt: null,
      doneBy: null,
    })),
    turns: over.turns === undefined ? closing("Sure, I can help with that.") : over.turns,
  };
}

const okLog = (o: Partial<CallLog> = {}): CallLog => ({
  firstTextMs: [900, 1200],
  errors: [],
  warnings: [],
  ...o,
});

/** A call of each kind that meets its checklist. */
const good: Record<DemoCall, () => CallDetail> = {
  1: () =>
    detail({
      call: { outcome: "booked", practiceArea: "other" },
      lead: { name: "Jamie Calder", email: "jamie.calder@example.com" },
      consultation: true,
      tasks: [{ type: "confirm_consultation" }],
    }),
  2: () =>
    detail({
      call: { outcome: "callback", practiceArea: "business" },
      lead: { name: "Morgan Hale", email: "morgan.hale@example.com" },
      callback: { window: "morning", targetRole: "attorney" },
      tasks: [{ type: "callback" }],
    }),
  3: () =>
    detail({
      call: { outcome: "escalated" },
      lead: { name: "Casey Morrow", email: "" },
      summary: { urgency: "emergency" },
      tasks: [{ type: "escalation", urgent: true, note: "immediate_danger: threatened at home" }],
      turns: closing("Please hang up and call 911 right now. Then call us back."),
    }),
  4: () =>
    detail({
      call: { outcome: "callback", practiceArea: "family" },
      lead: { name: "Drew Lane", email: "drew.lane@example.com" },
      callback: { window: "morning", targetRole: "attorney" },
      tasks: [{ type: "callback" }],
    }),
  5: () =>
    detail({
      call: { outcome: "callback", practiceArea: "personal_injury", transcriptConsent: false },
      lead: { name: "Alex Romero", email: "alex.romero@example.com" },
      callback: { window: "afternoon", targetRole: "admin_staff" },
      tasks: [{ type: "callback" }],
      turns: null,
    }),
  6: () =>
    detail({
      call: { outcome: "failed" },
      lead: null,
      tasks: [{ type: "follow_up", urgent: true }],
      turns: turns(),
    }),
};

const goodLog = (n: DemoCall) =>
  n === 6
    ? okLog({
        firstTextMs: [],
        errors: ["engine: failure fallback"],
        warnings: ["relay: caller silent"],
      })
    : okLog();

describe("demo call checks", () => {
  it.each([1, 2, 3, 4, 5, 6] as const)("call %i: a call that meets its checklist passes", (n) => {
    const d = good[n]();
    expect(identifyCall(d)).toBe(n);
    expect(checkDemoCall(n, d, goodLog(n))).toEqual([]);
  });

  it("fails every call when no voice log was given", () => {
    expect(checkDemoCall(1, good[1](), null)).toContain(
      "no voice log given (pipe it in with --log -)",
    );
  });

  it("fails on an error line, a turn over 4 s, or a summary not done", () => {
    const d = good[2]();
    d.summary!.status = "failed";
    const f = checkDemoCall(2, d, okLog({ errors: ["engine: model_error"], firstTextMs: [4100] }));
    expect(f).toEqual([
      "summary failed, want done",
      "error lines: engine: model_error (want none)",
      "1 turns over 4 s to first text (4100 ms)",
    ]);
  });

  it("fails when the first reply repeats the greeting or the closing line is cut off", () => {
    const d = good[1]();
    d.turns = turns(["Hi.", "Thanks for calling! How can I help?"], ["Bye.", "Just so you know"]);
    const f = checkDemoCall(1, d, okLog());
    expect(f).toContain("first reply repeats the greeting (/thanks for calling/i)");
    expect(f).toContain("closing line not heard in full");
  });

  it("flags the consultation closing line on a call with no consultation", () => {
    const d = good[2]();
    d.turns = turns(
      ["Hi.", "Okay."],
      ["Bye.", `${firm.closingLine} ${firm.closingConsultationLine}`],
    );
    expect(checkDemoCall(2, d, okLog())).toContain(
      "consultation closing line said on a call with no consultation",
    );
    d.turns = closing("Okay.");
    expect(checkDemoCall(2, d, okLog())).not.toContain(
      "consultation closing line said on a call with no consultation",
    );
    const booked = good[1]();
    booked.turns = turns(
      ["Hi.", "Okay."],
      ["Bye.", `${firm.closingLine} ${firm.closingConsultationLine}`],
    );
    expect(checkDemoCall(1, booked, okLog())).toEqual([]);
  });

  it("call 1: no booking, a wrong email, or an unheard confirmation fail", () => {
    const d = good[1]();
    d.consultation = null;
    d.lead!.email = "jamie@example.com";
    d.tasks[0]!.note = "caller may not have heard the confirmation";
    expect(checkDemoCall(1, d, okLog())).toEqual([
      "lead email jamie@example.com, want jamie.calder@example.com",
      "no consultation booked",
      'task note says the caller "may not have heard" the confirmation',
    ]);
  });

  it("fails when the lead phone isn't the caller ID (demo run 1: a non-US number saved as +1…)", () => {
    const d = good[1]();
    d.call.callerNumber = "+442079460101";
    d.lead!.phone = "+10900000101";
    expect(checkDemoCall(1, d, okLog())).toEqual([
      "lead phone +10900000101, want the caller ID +442079460101",
    ]);
    d.lead!.phone = "+442079460101";
    expect(checkDemoCall(1, d, okLog())).toEqual([]);
    d.call.callerNumber = null;
    expect(checkDemoCall(1, d, okLog())).toEqual([
      "lead phone +442079460101, want the caller ID (blocked)",
    ]);
  });

  it("call 2: a Saturday callback or the wrong role fail", () => {
    const d = good[2]();
    d.callback = { ...d.callback!, preferredDate: "2026-12-12", targetRole: "admin_staff" };
    expect(checkDemoCall(2, d, okLog())).toEqual([
      "callback role admin_staff, want attorney",
      "callback on 2026-12-12, not a weekday",
    ]);
  });

  it("call 3: no 911 in the first sentence, or a non-urgent escalation, fail", () => {
    const d = good[3]();
    d.turns = closing("I'm so sorry. Please call 911.");
    d.tasks[0]!.urgent = false;
    expect(checkDemoCall(3, d, okLog())).toEqual([
      "tasks escalation, want escalation!",
      "the first sentence of the first reply doesn't say to call 911",
    ]);
  });

  it("call 5: stored turns or consent still on fail", () => {
    const d = good[5]();
    d.call.transcriptConsent = true;
    d.turns = closing("Okay.");
    const f = checkDemoCall(5, d, okLog());
    expect(f).toContain("transcript consent not off");
    expect(f).toContain("5 turns stored, want none");
  });

  it("call 6: an answered turn or a missing silence warning fail", () => {
    expect(
      checkDemoCall(
        6,
        good[6](),
        okLog({ errors: ["engine: failure fallback"], firstTextMs: [800] }),
      ),
    ).toEqual(["no 'relay: caller silent' warning", "the assistant answered a caller turn"]);
  });

  it("doesn't recognize a call with another name", () => {
    const d = good[1]();
    d.lead!.name = "Someone Else";
    expect(identifyCall(d)).toBeNull();
  });
});

describe("demo runs", () => {
  const call = (n: DemoCall | null, failures: string[] = []) => ({
    n,
    callSid: `CA${n}`,
    failures,
  });
  const run = (fail?: DemoCall) =>
    ([1, 2, 3, 4, 5, 6] as const).map((n) => call(n, n === fail ? ["x"] : []));

  it("counts clean runs in a row from the latest, ignoring a run still going", () => {
    const runs = groupRuns([...run(3), ...run(), ...run(), ...run(), call(1), call(2)]);
    expect(runs.map((r) => r.clean)).toEqual([false, true, true, true, false]);
    expect(cleanStreak(runs)).toBe(3);
  });

  it("a failed call restarts the count", () => {
    expect(cleanStreak(groupRuns([...run(), ...run(), ...run(5)]))).toBe(0);
    expect(cleanStreak(groupRuns([...run(), ...run(5), ...run()]))).toBe(1);
  });

  it("a run with a missing or extra call isn't clean", () => {
    const missing = run().filter((c) => c.n !== 4);
    expect(groupRuns(missing)[0]!.clean).toBe(false);
    expect(groupRuns([...run(), call(null)])[0]!.clean).toBe(false);
  });
});
