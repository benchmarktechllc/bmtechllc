import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { countCalls, createDb, recordCallEnd, recordCallStart, schema } from "../src/db";
import { runMigrations } from "../src/db/migrate";

// Integration test against the Compose Postgres (127.0.0.1:55432). Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("calls table (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const sid = `CA-test-${Date.now()}`;

  beforeAll(async () => {
    await runMigrations(conn!.db);
  });

  afterAll(async () => {
    await conn!.db.delete(schema.calls).where(eq(schema.calls.twilioCallSid, sid));
    await conn!.close();
  });

  it("creates one row per call SID, even if setup repeats", async () => {
    const before = await countCalls(conn!.db);
    await recordCallStart(conn!.db, { callSid: sid, callerNumber: "+15550100003" });
    await recordCallStart(conn!.db, { callSid: sid, callerNumber: "+15550100003" });
    expect(await countCalls(conn!.db)).toBe(before + 1);
  });

  it("sets the end time once", async () => {
    const first = new Date("2026-01-01T00:00:00Z");
    await recordCallEnd(conn!.db, sid, first);
    await recordCallEnd(conn!.db, sid, new Date("2026-01-02T00:00:00Z"));
    const [row] = await conn!.db
      .select()
      .from(schema.calls)
      .where(eq(schema.calls.twilioCallSid, sid));
    expect(row?.endedAt?.toISOString()).toBe(first.toISOString());
    expect(row?.transcriptConsent).toBe(true);
  });
});
