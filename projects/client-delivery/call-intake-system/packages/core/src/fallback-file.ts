import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * A follow-up task that couldn't be written to the database. One JSON object
 * per line. Call identifiers and the reason only: never what was said.
 */
export interface FallbackTask {
  at: string;
  callSid: string;
  callId: string;
  type: "follow_up";
  urgent: true;
  reason: string;
}

/** Appends one task to the fallback file, creating its folder if needed. */
export async function appendFallbackTask(path: string, task: FallbackTask): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(task)}\n`, { encoding: "utf8", mode: 0o600 });
}
