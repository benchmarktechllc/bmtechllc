/** Reads the voice server's pino JSON log lines for the demo report. Never reads transcript text (there is none in the log). */

export interface CallLog {
  /** Server-side prompt-to-first-text times of each answered turn ("relay: first text"). */
  firstTextMs: number[];
  /** Messages of error-level lines (pino level 50 and up). */
  errors: string[];
  warnings: string[];
}

export interface ParsedLog {
  byCall: Map<string, CallLog>;
  /** Error lines that carry no call SID. */
  unattributedErrors: string[];
}

const ERROR = 50;
const WARN = 40;

export function parseVoiceLog(text: string): ParsedLog {
  const byCall = new Map<string, CallLog>();
  const unattributedErrors: string[] = [];
  const entry = (sid: string) => {
    let c = byCall.get(sid);
    if (!c) byCall.set(sid, (c = { firstTextMs: [], errors: [], warnings: [] }));
    return c;
  };
  for (const raw of text.split("\n")) {
    const start = raw.indexOf("{");
    if (start === -1) continue;
    let line: Record<string, unknown>;
    try {
      line = JSON.parse(raw.slice(start)) as Record<string, unknown>;
    } catch {
      continue;
    }
    const sid = typeof line.callSid === "string" ? line.callSid : null;
    const level = typeof line.level === "number" ? line.level : 0;
    const msg = String(line.msg ?? "");
    const detail = typeof line.errName === "string" ? `${msg} (${line.errName})` : msg;
    if (sid && msg === "relay: first text" && typeof line.firstTextMs === "number") {
      entry(sid).firstTextMs.push(line.firstTextMs);
    }
    if (level >= ERROR) {
      if (sid) entry(sid).errors.push(detail);
      else unattributedErrors.push(detail);
    } else if (level >= WARN && sid) {
      entry(sid).warnings.push(detail);
    }
  }
  return { byCall, unattributedErrors };
}

/** Nearest-rank percentile, the same definition the voice server logs per call. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(1, Math.ceil((p / 100) * sorted.length)) - 1]!;
}

/**
 * Error lines the model-failure demo call is expected to log: the simulated
 * model error and the fallback it triggers. Anything else is a failed call.
 */
export const EXPECTED_FAULT_ERRORS = [
  "engine: model_error (SimulatedModelFailure)",
  "engine: failure fallback",
];
