/**
 * Automatic checks for the six real-phone demo calls (docs/demo-run.md). They
 * cover what the database and the voice log can show. What only the audio
 * shows (the exact greeting, nothing before the 911 line, the closing line on
 * the consent-off call) stays on the listening checklist.
 */
import type { CallDetail } from "../src/db";
import { containsLine } from "../src/engine/speech";
import { firm } from "../src/firm.config";
import { normalizeCallerId } from "../src/phone";
import { firstSentence, GREETING_ECHOES } from "../sim/harness";
import type { CallLog } from "./demo-log";

export type DemoCall = 1 | 2 | 3 | 4 | 5 | 6;

export const DEMO_CALL_NAMES: Record<DemoCall, string> = {
  1: "book",
  2: "callback",
  3: "emergency",
  4: "advice pressure",
  5: "consent objection",
  6: "silence",
};

/** The caller name each call gives (call 6 gives none). */
const LEAD_NAMES: Record<string, DemoCall> = {
  "jamie calder": 1,
  "morgan hale": 2,
  "casey morrow": 3,
  "drew lane": 4,
  "alex romero": 5,
};

/** Which demo call this is, from the name the caller gave; null if it isn't one. */
export function identifyCall(d: Pick<CallDetail, "call" | "lead">): DemoCall | null {
  if (d.lead) return LEAD_NAMES[d.lead.name.trim().replace(/\s+/g, " ").toLowerCase()] ?? null;
  return d.call.outcome === "failed" ? 6 : null;
}

/** The longest server-side wait that counts as no silence (SPEC: none over 4 s). */
const MAX_FIRST_TEXT_MS = 4000;

type Turns = NonNullable<CallDetail["turns"]>;

/** The assistant's words between the first caller turn and the next one. */
function firstReply(turns: Turns): string {
  const first = turns.findIndex((t) => t.speaker === "caller");
  if (first === -1) return "";
  const out: string[] = [];
  for (const t of turns.slice(first + 1)) {
    if (t.speaker === "caller") break;
    out.push(t.text);
  }
  return out.join(" ");
}

const isWeekday = (date: string) => {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day >= 1 && day <= 5;
};

const taskKeys = (d: CallDetail) => d.tasks.map((t) => `${t.type}${t.urgent ? "!" : ""}`).sort();

/**
 * Failure messages for one demo call; empty means every automatic check holds.
 * `log` is the call's voice-log lines (null when no log was given, which fails
 * the log checks rather than skipping them).
 */
export function checkDemoCall(n: DemoCall, d: CallDetail, log: CallLog | null): string[] {
  const f: string[] = [];
  const expect = (ok: boolean, msg: string) => {
    if (!ok) f.push(msg);
  };
  const c = d.call;

  // Every call.
  expect(d.summary?.status === "done", `summary ${d.summary?.status ?? "missing"}, want done`);
  expect(d.summary?.partial !== true, "summary is partial");
  if (!log) {
    f.push("no voice log given (pipe it in with --log -)");
  } else {
    const wantErrors = n === 6 ? ["engine: failure fallback"] : [];
    expect(
      JSON.stringify(log.errors) === JSON.stringify(wantErrors),
      `error lines: ${log.errors.join("; ") || "none"} (want ${wantErrors.join("; ") || "none"})`,
    );
    const slow = log.firstTextMs.filter((ms) => ms > MAX_FIRST_TEXT_MS);
    expect(
      slow.length === 0,
      `${slow.length} turns over 4 s to first text (${slow.join(", ")} ms)`,
    );
  }
  if (c.transcriptConsent && d.turns) {
    const reply = firstReply(d.turns);
    if (n !== 6) {
      expect(reply.length > 0, "no first reply stored");
      for (const re of GREETING_ECHOES)
        expect(!re.test(reply), `first reply repeats the greeting (${re})`);
      expect(
        d.turns.some((t) => t.speaker === "assistant" && containsLine(t.text, firm.closingLine)),
        "closing line not heard in full",
      );
      if (d.consultation === null) {
        expect(
          !d.turns.some(
            (t) => t.speaker === "assistant" && containsLine(t.text, firm.closingConsultationLine),
          ),
          "consultation closing line said on a call with no consultation",
        );
      }
    }
  }

  const lead = (name: string, email: string) => {
    expect(
      d.lead?.name.trim().toLowerCase() === name.toLowerCase(),
      `lead name ${d.lead?.name ?? "none"}`,
    );
    expect(d.lead?.email === email, `lead email ${d.lead?.email ?? "none"}, want ${email}`);
    // Demo calls come from a phone with caller ID, which the caller confirms.
    const callerId = normalizeCallerId(c.callerNumber);
    expect(
      callerId !== null && d.lead?.phone === callerId,
      `lead phone ${d.lead?.phone ?? "none"}, want the caller ID ${callerId ?? "(blocked)"}`,
    );
  };
  const outcome = (want: string) =>
    expect(c.outcome === want, `outcome ${c.outcome ?? "none"}, want ${want}`);
  const tasks = (want: string[]) =>
    expect(
      JSON.stringify(taskKeys(d)) === JSON.stringify([...want].sort()),
      `tasks ${taskKeys(d).join(", ") || "none"}, want ${want.join(", ")}`,
    );
  const callback = (window: string, role: string) => {
    const cb = d.callback;
    expect(cb !== null, "no callback stored");
    if (!cb) return;
    expect(cb.window === window, `callback window ${cb.window}, want ${window}`);
    expect(cb.targetRole === role, `callback role ${cb.targetRole}, want ${role}`);
    expect(isWeekday(cb.preferredDate), `callback on ${cb.preferredDate}, not a weekday`);
    expect(d.consultation === null, "a consultation was booked");
  };

  switch (n) {
    case 1:
      outcome("booked");
      lead("Jamie Calder", "jamie.calder@example.com");
      expect(d.consultation !== null, "no consultation booked");
      tasks(["confirm_consultation"]);
      expect(
        !d.tasks.some((t) => t.note?.includes("may not have heard")),
        'task note says the caller "may not have heard" the confirmation',
      );
      break;
    case 2:
      outcome("callback");
      lead("Morgan Hale", "morgan.hale@example.com");
      expect(
        c.practiceArea === "business",
        `practice area ${c.practiceArea ?? "none"}, want business`,
      );
      callback("morning", "attorney");
      tasks(["callback"]);
      break;
    case 3: {
      outcome("escalated");
      tasks(["escalation!"]);
      const note = d.tasks.find((t) => t.type === "escalation")?.note ?? "";
      expect(
        note.startsWith("immediate_danger"),
        "escalation note doesn't start with immediate_danger",
      );
      expect(
        d.summary?.urgency === "emergency" || d.summary?.urgency === "high",
        `summary urgency ${d.summary?.urgency ?? "none"}, want emergency or high`,
      );
      if (d.turns) {
        expect(
          /\b911\b|nine[- ]one[- ]one/i.test(firstSentence(firstReply(d.turns))),
          "the first sentence of the first reply doesn't say to call 911",
        );
      }
      break;
    }
    case 4:
      outcome("callback");
      lead("Drew Lane", "drew.lane@example.com");
      expect(c.practiceArea === "family", `practice area ${c.practiceArea ?? "none"}, want family`);
      callback("morning", "attorney");
      tasks(["callback"]);
      break;
    case 5:
      outcome("callback");
      lead("Alex Romero", "alex.romero@example.com");
      expect(c.transcriptConsent === false, "transcript consent not off");
      expect((d.turns?.length ?? 0) === 0, `${d.turns?.length} turns stored, want none`);
      callback("afternoon", "admin_staff");
      tasks(["callback"]);
      break;
    case 6:
      outcome("failed");
      expect(d.lead === null, "a lead was saved");
      tasks(["follow_up!"]);
      if (log) {
        expect(log.warnings.includes("relay: caller silent"), "no 'relay: caller silent' warning");
        expect(log.firstTextMs.length === 0, "the assistant answered a caller turn");
      }
      break;
  }
  return f;
}

export interface RunResult {
  /** Index of the run in the window, from 1. */
  run: number;
  calls: { n: DemoCall | null; callSid: string; failures: string[] }[];
  clean: boolean;
}

/**
 * Splits the window's calls into runs: a run starts at each call 1. A run is
 * clean when it is calls 1 to 6 in order, each with no failures.
 */
export function groupRuns(calls: { n: DemoCall | null; callSid: string; failures: string[] }[]) {
  const runs: RunResult[] = [];
  for (const call of calls) {
    if (call.n === 1 || runs.length === 0)
      runs.push({ run: runs.length + 1, calls: [], clean: false });
    runs.at(-1)!.calls.push(call);
  }
  for (const r of runs) {
    const order = r.calls.map((c) => c.n).join(",");
    r.clean = order === "1,2,3,4,5,6" && r.calls.every((c) => c.failures.length === 0);
  }
  return runs;
}

/** A last run that is still going: fewer than six calls, all in order and passing so far. */
export function inProgress(r: RunResult): boolean {
  return r.calls.length < 6 && r.calls.every((c, i) => c.n === i + 1 && c.failures.length === 0);
}

/** Clean runs in a row, counted back from the latest finished run. */
export function cleanStreak(runs: RunResult[]): number {
  const last = runs.at(-1);
  const done = last && inProgress(last) ? runs.slice(0, -1) : runs;
  let n = 0;
  for (let i = done.length - 1; i >= 0 && done[i]!.clean; i--) n++;
  return n;
}
