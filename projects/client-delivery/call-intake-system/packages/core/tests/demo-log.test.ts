import { describe, expect, it } from "vitest";
import { parseVoiceLog, percentile } from "../scripts/demo-log";

const line = (o: Record<string, unknown>) => JSON.stringify({ time: 1, pid: 1, ...o });

describe("demo report log parsing", () => {
  it("collects first-text times, errors and warnings per call SID", () => {
    const text = [
      line({ level: 30, callSid: "CA1", msg: "relay: first text", firstTextMs: 900 }),
      line({ level: 30, callSid: "CA1", msg: "engine: model response", firstTextMs: 5 }),
      line({ level: 30, callSid: "CA1", msg: "relay: first text", firstTextMs: 1500 }),
      line({
        level: 50,
        callSid: "CA2",
        msg: "engine: model_error",
        errName: "InternalServerError",
      }),
      line({ level: 50, callSid: "CA2", msg: "engine: failure fallback" }),
      line({ level: 40, callSid: "CA2", msg: "relay: turn failed" }),
      line({ level: 50, msg: "slots: generation failed" }),
      "not json",
      `voice-1  | ${line({ level: 30, callSid: "CA3", msg: "relay: first text", firstTextMs: 700 })}`,
    ].join("\n");
    const log = parseVoiceLog(text);
    expect(log.byCall.get("CA1")!.firstTextMs).toEqual([900, 1500]);
    expect(log.byCall.get("CA2")!.errors).toEqual([
      "engine: model_error (InternalServerError)",
      "engine: failure fallback",
    ]);
    expect(log.byCall.get("CA2")!.warnings).toEqual(["relay: turn failed"]);
    expect(log.byCall.get("CA3")!.firstTextMs).toEqual([700]);
    expect(log.unattributedErrors).toEqual(["slots: generation failed"]);
  });

  it("uses nearest-rank percentiles", () => {
    expect(percentile([], 50)).toBeNull();
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
  });
});
