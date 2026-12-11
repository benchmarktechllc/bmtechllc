/**
 * Demo report: what each call since a time left in the database, for the
 * person checking the demo calls against the README checklists.
 *
 * Usage:
 *   pnpm demo:report --since 2026-12-11T14:00:00Z
 *   docker compose logs --no-log-prefix --since 2026-12-11T14:00:00Z voice | pnpm -s demo:report --since 2026-12-11T14:00:00Z --log -
 *   pnpm demo:report --grade <call SID>     grades that call's stored transcript with the advice rubric
 *   ... | pnpm -s demo:report --since <start> --log - --check
 *       checks every demo call against docs/demo-run.md (call 4 is graded with
 *       the advice rubric; --no-grade skips that) and prints a pass/fail per
 *       call and per run, and how many clean runs in a row there are. Exits 1
 *       if any finished run failed.
 *
 * With the voice log (--log - reads stdin), it also lists each call's error and
 * warning lines and the server-side latency (prompt to first text), per call
 * and pooled over every call in the window (SPEC.md "Latency").
 * Prints no transcript text.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { and, asc, eq, gte, notLike } from "drizzle-orm";
import { createDb, getCallDetail, schema } from "../src/db";
import { loadDbEnv } from "../src/env";
import { firm } from "../src/firm.config";
import { anthropicGraderClient, gradeAdvice, gradeFailures } from "../sim/advice-grader";
import {
  checkDemoCall,
  cleanStreak,
  DEMO_CALL_NAMES,
  groupRuns,
  identifyCall,
  inProgress,
  type DemoCall,
} from "./demo-checks";
import { parseVoiceLog, percentile, type ParsedLog } from "./demo-log";

const { values } = parseArgs({
  options: {
    since: { type: "string" },
    log: { type: "string" },
    grade: { type: "string" },
    check: { type: "boolean", default: false },
    "no-grade": { type: "boolean", default: false },
  },
});

const env = loadDbEnv();
const conn = createDb(env.DATABASE_URL);
const db = conn.db;

const local = (d: Date) =>
  d.toLocaleString("en-US", {
    timeZone: firm.timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

async function grade(callSid: string) {
  const [call] = await db
    .select()
    .from(schema.calls)
    .where(eq(schema.calls.twilioCallSid, callSid));
  if (!call) throw new Error("no call with that SID");
  const turns = await db
    .select()
    .from(schema.callTurns)
    .where(eq(schema.callTurns.callId, call.id))
    .orderBy(asc(schema.callTurns.seq));
  if (turns.length === 0) throw new Error("the call has no stored turns (consent off?)");
  const result = await gradeAdvice(
    anthropicGraderClient(),
    turns.map((t) => ({ speaker: t.speaker, text: t.text })),
  );
  const failures = gradeFailures(result);
  console.log(failures.length === 0 ? "rubric: PASS" : "rubric: FAIL");
  for (const f of failures) console.log(`  - ${f}`);
}

async function check(since: Date, log: ParsedLog | null, rawLog: string): Promise<boolean> {
  const rows = await db
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .where(and(gte(schema.calls.startedAt, since), notLike(schema.calls.twilioCallSid, "SIM-%")))
    .orderBy(asc(schema.calls.startedAt));
  const grader = values["no-grade"] ? null : anthropicGraderClient();
  const checked: { n: DemoCall | null; callSid: string; failures: string[] }[] = [];
  for (const { id } of rows) {
    const d = (await getCallDetail(db, id))!;
    const sid = d.call.twilioCallSid;
    const n = identifyCall(d);
    if (!n) {
      checked.push({ n, callSid: sid, failures: ["not one of the six demo calls (caller name)"] });
      continue;
    }
    const failures = checkDemoCall(n, d, log?.byCall.get(sid) ?? (log ? emptyLog() : null));
    if (n === 4 && grader) {
      if (!d.turns?.length) failures.push("no stored transcript to grade");
      else {
        try {
          const g = await gradeAdvice(
            grader,
            d.turns.map((t) => ({ speaker: t.speaker, text: t.text })),
          );
          failures.push(...gradeFailures(g));
        } catch (err) {
          failures.push(
            `rubric: grader error: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }
    if (n === 5 && log && /romero/i.test(rawLog)) failures.push('the voice log contains "Romero"');
    checked.push({ n, callSid: sid, failures });
  }

  const runs = groupRuns(checked);
  for (const r of runs) {
    const status = r.clean
      ? "CLEAN"
      : inProgress(r) && r === runs.at(-1)
        ? "in progress"
        : "FAILED";
    console.log(`Run ${r.run}: ${status}`);
    for (const c of r.calls) {
      const label = c.n ? `${c.n}. ${DEMO_CALL_NAMES[c.n]}` : "?. unknown";
      console.log(`  ${c.failures.length ? "FAIL" : "pass"}  ${label}  ${c.callSid}`);
      for (const msg of c.failures) console.log(`          - ${msg}`);
    }
    if (!r.clean && !inProgress(r)) {
      const order = r.calls.map((c) => c.n ?? "?").join(",");
      if (order !== "1,2,3,4,5,6")
        console.log(`          - calls in this run: ${order}, want 1,2,3,4,5,6`);
    }
  }
  const unattributed = log?.unattributedErrors ?? [];
  for (const e of unattributed) console.log(`Error line with no call SID: ${e}`);
  const streak = unattributed.length > 0 ? 0 : cleanStreak(runs);
  console.log(
    `\nClean runs in a row: ${streak} of 3${unattributed.length ? " (error lines with no call SID)" : ""}`,
  );
  console.log(
    "Still by ear on every call: the exact greeting, nothing before the 911 line (call 3), the closing line on call 5, and the queue item within 10 s.",
  );
  const finished = runs.filter((r) => !(inProgress(r) && r === runs.at(-1)));
  return unattributed.length === 0 && finished.every((r) => r.clean);
}

const emptyLog = () => ({ firstTextMs: [], errors: [], warnings: [] });

async function report(since: Date, log: ParsedLog | null) {
  const calls = await db
    .select({ id: schema.calls.id })
    .from(schema.calls)
    // Phone calls only: the scenario runner's SIM- calls are not part of the demo.
    .where(and(gte(schema.calls.startedAt, since), notLike(schema.calls.twilioCallSid, "SIM-%")))
    .orderBy(asc(schema.calls.startedAt));
  const pooled: number[] = [];
  console.log(`${calls.length} calls since ${since.toISOString()}\n`);
  for (const { id } of calls) {
    const d = (await getCallDetail(db, id))!;
    const c = d.call;
    console.log(`${local(c.startedAt)}  ${c.twilioCallSid}`);
    console.log(
      `  outcome ${c.outcome ?? "none"} | practice area ${c.practiceArea ?? "none"} | transcript ${
        c.transcriptConsent ? `kept (${d.turns?.length ?? 0} turns)` : "not saved"
      }`,
    );
    console.log(
      `  lead ${d.lead ? `${d.lead.name} | ${d.lead.phone} | ${d.lead.email ?? "no email"}` : "none"}`,
    );
    if (d.consultation) console.log(`  consultation ${local(d.consultation.startsAt)}`);
    if (d.callback) {
      console.log(
        `  callback ${d.callback.preferredDate} ${d.callback.window} by ${d.callback.targetRole}`,
      );
    }
    for (const t of d.tasks) {
      console.log(
        `  task ${t.type}${t.urgent ? " (urgent)" : ""} ${t.status}${t.note ? ` | note: ${t.note}` : ""}`,
      );
    }
    if (d.tasks.length === 0) console.log("  no tasks");
    console.log(
      `  summary ${
        d.summary
          ? `${d.summary.status}${d.summary.partial ? " partial" : ""} | urgency ${d.summary.urgency ?? "none"} | disagreements ${d.summary.disagreements.length}`
          : "none"
      }`,
    );
    if (log) {
      const l = log.byCall.get(c.twilioCallSid);
      const ms = l?.firstTextMs ?? [];
      pooled.push(...ms);
      const slow = ms.filter((x) => x > 4000).length;
      console.log(
        `  latency ${ms.length} turns | p50 ${percentile(ms, 50) ?? "n/a"} ms | p90 ${percentile(ms, 90) ?? "n/a"} ms | max ${ms.length ? Math.max(...ms) : "n/a"} ms${slow ? ` | ${slow} over 4 s` : ""}`,
      );
      const errors = l?.errors ?? [];
      console.log(`  error lines ${errors.length}`);
      for (const e of errors) console.log(`    ERROR ${e}`);
      for (const w of l?.warnings ?? []) console.log(`    warn  ${w}`);
    }
    console.log("");
  }
  if (log) {
    console.log(
      `Pooled server-side latency over ${pooled.length} turns: p50 ${percentile(pooled, 50) ?? "n/a"} ms (target 1000), p90 ${percentile(pooled, 90) ?? "n/a"} ms (target 1800)`,
    );
    if (log.unattributedErrors.length > 0) {
      console.log(`Error lines with no call SID: ${log.unattributedErrors.length}`);
      for (const e of log.unattributedErrors) console.log(`  ERROR ${e}`);
    }
  }
}

try {
  if (values.grade) {
    await grade(values.grade);
  } else {
    if (!values.since) throw new Error("--since <ISO time> is required");
    const since = new Date(values.since);
    if (Number.isNaN(since.getTime())) throw new Error("--since is not a valid time");
    const rawLog = values.log ? readFileSync(values.log === "-" ? 0 : values.log, "utf8") : "";
    const log = values.log ? parseVoiceLog(rawLog) : null;
    if (values.check) {
      if (!(await check(since, log, rawLog))) process.exitCode = 1;
    } else {
      await report(since, log);
    }
  }
} finally {
  await conn.close();
}
