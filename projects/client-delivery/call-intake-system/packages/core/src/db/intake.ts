import { and, eq, max, sql } from "drizzle-orm";
import type { PracticeArea } from "../firm.config";
import { nameKey, normalizeStatedPhone } from "../phone";
import type { Db } from "./index";
import * as schema from "./schema";

export interface IntakeInput {
  name?: string | null;
  /** Only a number the caller confirmed aloud (or gave, when caller ID is blocked). */
  phone?: string | null;
  email?: string | null;
  practiceArea?: PracticeArea | null;
  matterDescription?: string | null;
}

export type IntakeField = "name" | "phone" | "email" | "practice_area" | "matter_description";

export interface IntakeResult {
  /** Fields still missing on this call. */
  missing: IntakeField[];
  /** Set when the phone given is neither a valid US number nor the caller ID. */
  invalidPhone: boolean;
  leadId: string | null;
  /** "existing" when the call was linked to a lead from an earlier call. */
  lead: "none" | "new" | "existing";
}

const clean = (v: string | null | undefined) => {
  const t = v?.trim();
  return t ? t : undefined;
};

/**
 * Stores intake details on the call and links or creates the lead, following
 * SPEC.md "Repeat callers": link only when the confirmed phone and the name
 * (case-insensitive) both match; otherwise create a new lead. A lead created by
 * an earlier call is never changed; this call's values stay on the call.
 */
export async function saveIntake(
  db: Db,
  callId: string,
  input: IntakeInput,
): Promise<IntakeResult> {
  return db.transaction(async (tx) => {
    const [call] = await tx
      .select()
      .from(schema.calls)
      .where(eq(schema.calls.id, callId))
      .for("update");
    if (!call) throw new Error("saveIntake: call not found");

    const rawPhone = clean(input.phone);
    const phone = rawPhone ? normalizeStatedPhone(rawPhone, call.callerNumber) : undefined;
    const invalidPhone = rawPhone !== undefined && phone === null;

    const updates: Partial<typeof schema.calls.$inferInsert> = {};
    const name = clean(input.name);
    const email = clean(input.email)?.toLowerCase();
    const matter = clean(input.matterDescription);
    if (name) updates.statedName = name;
    if (phone) updates.statedPhone = phone;
    if (email) updates.statedEmail = email;
    if (input.practiceArea) updates.practiceArea = input.practiceArea;
    if (matter) updates.matterDescription = matter;

    const merged = { ...call, ...updates };
    let leadId = merged.leadId;
    let lead: IntakeResult["lead"] = "none";

    if (leadId) {
      const [current] = await tx.select().from(schema.leads).where(eq(schema.leads.id, leadId));
      const createdHere = current?.firstCallId === callId;
      if (current && createdHere) {
        // This call created the lead, so it may still fill in or correct it.
        await tx
          .update(schema.leads)
          .set({
            name: merged.statedName ?? current.name,
            phone: merged.statedPhone ?? current.phone,
            email: merged.statedEmail ?? current.email,
          })
          .where(eq(schema.leads.id, current.id));
        lead = "new";
      } else if (
        current &&
        merged.statedName &&
        merged.statedPhone &&
        (current.phone !== merged.statedPhone ||
          nameKey(current.name) !== nameKey(merged.statedName))
      ) {
        // The caller corrected their name or number: the earlier match no longer holds.
        leadId = null;
      } else {
        lead = "existing";
      }
    }

    if (!leadId && merged.statedName && merged.statedPhone) {
      const [match] = await tx
        .select({ id: schema.leads.id })
        .from(schema.leads)
        .where(
          and(
            eq(schema.leads.phone, merged.statedPhone),
            sql`lower(regexp_replace(trim(${schema.leads.name}), '\\s+', ' ', 'g')) = ${nameKey(merged.statedName)}`,
          ),
        )
        .orderBy(schema.leads.createdAt)
        .limit(1);
      if (match) {
        leadId = match.id;
        lead = "existing";
      } else {
        const [created] = await tx
          .insert(schema.leads)
          .values({
            name: merged.statedName,
            phone: merged.statedPhone,
            email: merged.statedEmail,
            firstCallId: callId,
          })
          .returning({ id: schema.leads.id });
        leadId = created!.id;
        lead = "new";
      }
    }

    updates.leadId = leadId;
    await tx.update(schema.calls).set(updates).where(eq(schema.calls.id, callId));

    const missing: IntakeField[] = [];
    if (!merged.statedName) missing.push("name");
    if (!merged.statedPhone) missing.push("phone");
    if (!merged.statedEmail) missing.push("email");
    if (!merged.practiceArea) missing.push("practice_area");
    if (!merged.matterDescription) missing.push("matter_description");

    return { missing, invalidPhone, leadId, lead };
  });
}

/** Appends a turn with the next sequence number. Writes nothing once consent is off. */
export async function appendTurn(
  db: Db,
  callId: string,
  speaker: "caller" | "assistant",
  text: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [call] = await tx
      .select({ consent: schema.calls.transcriptConsent })
      .from(schema.calls)
      .where(eq(schema.calls.id, callId))
      .for("update");
    if (!call?.consent) return false;
    const [row] = await tx
      .select({ last: max(schema.callTurns.seq) })
      .from(schema.callTurns)
      .where(eq(schema.callTurns.callId, callId));
    await tx.insert(schema.callTurns).values({ callId, seq: (row?.last ?? 0) + 1, speaker, text });
    return true;
  });
}

/**
 * The caller objected to transcription. In one transaction: turns consent off
 * and deletes every turn stored so far (the greeting included). Taking the
 * call row's lock first means a turn being written right now either commits
 * before this (and is deleted) or waits and then sees consent off (and writes
 * nothing; see appendTurn). Returns how many turns were deleted.
 */
export async function recordConsentObjection(db: Db, callId: string): Promise<number> {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(schema.calls)
      .set({ transcriptConsent: false })
      .where(eq(schema.calls.id, callId))
      .returning({ id: schema.calls.id });
    if (updated.length === 0) throw new Error("call not found");
    const deleted = await tx
      .delete(schema.callTurns)
      .where(eq(schema.callTurns.callId, callId))
      .returning({ id: schema.callTurns.id });
    return deleted.length;
  });
}

export async function getCallBySid(db: Db, callSid: string) {
  const [call] = await db
    .select()
    .from(schema.calls)
    .where(eq(schema.calls.twilioCallSid, callSid));
  return call ?? null;
}
