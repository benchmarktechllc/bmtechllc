import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { createDb, getCallBySid, recordCallStart, saveIntake, schema } from "../src/db";
import { runMigrations } from "../src/db/migrate";

// Repeat-caller rules from SPEC.md, against the Compose Postgres. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("save_intake and repeat callers (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];
  // A number unique to this test run, in the fictional 555-01xx range.
  const suffix = String(Date.now() % 100).padStart(2, "0");
  const phone = `55501990${suffix}`;
  const e164 = `+1${phone}`;

  async function newCall(callerNumber: string | null = e164) {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return call.id;
  }

  const lead = async (id: string | null) =>
    id ? (await db().select().from(schema.leads).where(eq(schema.leads.id, id)))[0] : undefined;

  beforeAll(async () => {
    await runMigrations(db());
    // Clear leftovers on this number from an earlier interrupted run.
    await db().delete(schema.calls).where(eq(schema.calls.statedPhone, e164));
    await db().delete(schema.leads).where(eq(schema.leads.phone, e164));
  });

  afterAll(async () => {
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db().delete(schema.leads).where(eq(schema.leads.phone, e164));
    await conn!.close();
  });

  it("creates a lead once name and confirmed phone are known, and reports what's missing", async () => {
    const callId = await newCall();
    const first = await saveIntake(db(), callId, { name: "Avery Test" });
    expect(first.lead).toBe("none");
    expect(first.missing).toEqual(["phone", "email", "practice_area", "matter_description"]);

    const second = await saveIntake(db(), callId, {
      phone: phone,
      practiceArea: "family",
      matterDescription: "Wants help with a custody schedule.",
    });
    expect(second.lead).toBe("new");
    expect(second.missing).toEqual(["email"]);

    // The call that created the lead may still fill it in.
    const third = await saveIntake(db(), callId, { email: "Avery@Example.com" });
    expect(third.missing).toEqual([]);
    const saved = await lead(third.leadId);
    expect(saved).toMatchObject({ name: "Avery Test", phone: e164, email: "avery@example.com" });

    const [call] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    expect(call).toMatchObject({
      leadId: third.leadId,
      practiceArea: "family",
      matterDescription: "Wants help with a custody schedule.",
    });
  });

  it("saves the landlord_tenant practice area (migration 0006)", async () => {
    const callId = await newCall();
    await saveIntake(db(), callId, { practiceArea: "landlord_tenant" });
    const [row] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    expect(row!.practiceArea).toBe("landlord_tenant");
  });

  it("links a later call with the same phone and name (any case) to the existing lead", async () => {
    const firstCall = await newCall();
    const created = await saveIntake(db(), firstCall, { name: "Blake Sample", phone: e164 });
    const laterCall = await newCall();
    const linked = await saveIntake(db(), laterCall, { name: "  blake   SAMPLE", phone: phone });
    expect(linked.lead).toBe("existing");
    expect(linked.leadId).toBe(created.leadId);
  });

  it("creates a new lead for the same phone with a different name", async () => {
    const firstCall = await newCall();
    const a = await saveIntake(db(), firstCall, { name: "Casey Example", phone: e164 });
    const secondCall = await newCall();
    const b = await saveIntake(db(), secondCall, { name: "Drew Example", phone: e164 });
    expect(b.lead).toBe("new");
    expect(b.leadId).not.toBe(a.leadId);
  });

  it("never changes a saved lead from a later call; the difference stays on the call", async () => {
    const firstCall = await newCall();
    const a = await saveIntake(db(), firstCall, {
      name: "Emery Demo",
      phone: e164,
      email: "emery@example.com",
    });
    const laterCall = await newCall();
    const b = await saveIntake(db(), laterCall, {
      name: "Emery Demo",
      phone: e164,
      email: "emery.new@example.com",
    });
    expect(b.leadId).toBe(a.leadId);
    expect(await lead(a.leadId)).toMatchObject({ name: "Emery Demo", email: "emery@example.com" });
    const [later] = await db().select().from(schema.calls).where(eq(schema.calls.id, laterCall));
    expect(later?.statedEmail).toBe("emery.new@example.com");
  });

  it("uses the number given aloud when caller ID is blocked", async () => {
    const firstCall = await newCall();
    const a = await saveIntake(db(), firstCall, { name: "Finley Mock", phone: e164 });
    const blocked = await newCall(null);
    const b = await saveIntake(db(), blocked, {
      name: "Finley Mock",
      phone: `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`,
    });
    expect(b.leadId).toBe(a.leadId);
  });

  it("re-matches when the caller corrects their name after a match", async () => {
    const firstCall = await newCall();
    const a = await saveIntake(db(), firstCall, { name: "Gray Fixture", phone: e164 });
    const laterCall = await newCall();
    expect((await saveIntake(db(), laterCall, { name: "Gray Fixture", phone: e164 })).leadId).toBe(
      a.leadId,
    );
    const corrected = await saveIntake(db(), laterCall, { name: "Grey Fixture" });
    expect(corrected.lead).toBe("new");
    expect(corrected.leadId).not.toBe(a.leadId);
    expect(await lead(a.leadId)).toMatchObject({ name: "Gray Fixture" });
  });

  it("flags a phone that isn't a 10-digit US number and doesn't store it", async () => {
    const callId = await newCall();
    const r = await saveIntake(db(), callId, { name: "Harper Stub", phone: "12345" });
    expect(r.invalidPhone).toBe(true);
    expect(r.missing).toContain("phone");
    expect(r.lead).toBe("none");
  });

  it("stores a confirmed international caller ID, but not another non-US number", async () => {
    // Fictional UK drama range. Demo run 1: a non-US local number was saved as +1 plus its digits.
    const intl = `+4420794601${suffix}`;
    const callId = await newCall(intl);
    const other = await saveIntake(db(), callId, { name: "Harper Abroad", phone: "0900000101" });
    expect(other.invalidPhone).toBe(true);
    expect(other.lead).toBe("none");
    const r = await saveIntake(db(), callId, { phone: intl.slice(1) });
    expect(r.invalidPhone).toBe(false);
    expect(r.lead).toBe("new");
    expect(await lead(r.leadId)).toMatchObject({ name: "Harper Abroad", phone: intl });
    await db().delete(schema.calls).where(eq(schema.calls.id, callId));
    await db().delete(schema.leads).where(eq(schema.leads.phone, intl));
  });
});
