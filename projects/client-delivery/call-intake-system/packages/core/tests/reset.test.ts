import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count } from "drizzle-orm";
import {
  countDemoData,
  createDb,
  DEMO_STAFF,
  generateSlots,
  getCallBySid,
  recordCallStart,
  resetDemoData,
  schema,
  seedStaff,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";

// The reset deletes everything, so it runs in a throwaway database on the same
// server, never in the one the demo and the other tests use. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;
const dbName = `intake_reset_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;

describe.skipIf(!url)("demo reset (throwaway Postgres database)", () => {
  const admin = url ? postgres(url, { max: 1, onnotice: () => {} }) : undefined;
  let conn: ReturnType<typeof createDb> | undefined;
  const db = () => conn!.db;
  const now = new Date("2026-12-10T15:00:00Z");

  beforeAll(async () => {
    await admin!.unsafe(`CREATE DATABASE ${dbName}`);
    const u = new URL(url!);
    u.pathname = `/${dbName}`;
    conn = createDb(u.toString());
    await runMigrations(db());
  });

  afterAll(async () => {
    await conn?.close();
    await admin!.unsafe(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin!.end();
  });

  it("clears calls and everything under them, leads and slots; keeps staff; makes fresh slots", async () => {
    await generateSlots(db(), now);
    await seedStaff(db(), DEMO_STAFF, "a-test-password-not-real");
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber: "+15550100190" });
    const call = (await getCallBySid(db(), callSid))!;
    const [lead] = await db()
      .insert(schema.leads)
      .values({ name: "Test Person", phone: "+15550100190", firstCallId: call.id })
      .returning();
    const [slot] = await db().select().from(schema.slots).limit(1);
    await db().insert(schema.consultations).values({ slotId: slot!.id, callId: call.id });
    await db().insert(schema.tasks).values({ callId: call.id, type: "follow_up", urgent: true });
    await db()
      .insert(schema.callTurns)
      .values({ callId: call.id, seq: 0, speaker: "assistant", text: "synthetic" });
    expect(lead).toBeDefined();

    const before = await countDemoData(db());
    expect(before).toMatchObject({ calls: 1, leads: 1, tasks: 1, consultations: 1, turns: 1 });

    const generated = await resetDemoData(db(), now);
    expect(generated).toBeGreaterThan(0);
    const after = await countDemoData(db());
    expect(after).toEqual({
      calls: 0,
      leads: 0,
      tasks: 0,
      consultations: 0,
      callbacks: 0,
      summaries: 0,
      turns: 0,
      slots: generated,
    });
    const [staff] = await db().select({ n: count() }).from(schema.staffUsers);
    expect(staff!.n).toBe(DEMO_STAFF.length);
  });
});
