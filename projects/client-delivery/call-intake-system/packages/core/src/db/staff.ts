import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "./index";
import * as schema from "./schema";

export interface StaffSeed {
  name: string;
  email: string;
}

/** The two demo staff users. Fictional people on a reserved `.test` domain. */
export const DEMO_STAFF: readonly StaffSeed[] = [
  { name: "Riley Ortega", email: "riley@gavelhead.test" },
  { name: "Sam Whitfield", email: "sam@gavelhead.test" },
];

/**
 * Creates each staff user with an email-and-password account, or resets the
 * password of one that exists. Safe to repeat. Returns the user ids by email.
 */
export async function seedStaff(
  db: Db,
  users: readonly StaffSeed[],
  password: string,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const u of users) {
    const email = u.email.toLowerCase();
    const hash = await hashPassword(password);
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: schema.staffUsers.id })
        .from(schema.staffUsers)
        .where(eq(schema.staffUsers.email, email));
      const userId = existing?.id ?? randomUUID();
      if (existing) {
        await tx
          .update(schema.staffUsers)
          .set({ name: u.name, updatedAt: new Date() })
          .where(eq(schema.staffUsers.id, userId));
      } else {
        await tx
          .insert(schema.staffUsers)
          .values({ id: userId, name: u.name, email, emailVerified: true });
      }
      const updated = await tx
        .update(schema.staffAccounts)
        .set({ password: hash, updatedAt: new Date() })
        .where(
          and(
            eq(schema.staffAccounts.userId, userId),
            eq(schema.staffAccounts.providerId, "credential"),
          ),
        )
        .returning({ id: schema.staffAccounts.id });
      if (updated.length === 0) {
        await tx.insert(schema.staffAccounts).values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: hash,
        });
      }
      ids.set(email, userId);
    });
  }
  return ids;
}

/** Shortest password staff can have. Better Auth enforces the same minimum at sign-in and change. */
export const MIN_PASSWORD_LENGTH = 12;

/** `addStaff` found the email already in use and was not asked to reset the password. */
export class StaffExistsError extends Error {
  override name = "StaffExistsError";
}

/**
 * Adds one staff account for one person. An existing email is refused unless
 * `resetPassword` is set, so a typo can't silently change someone's password.
 * The password is hashed here and never returned or logged.
 */
export async function addStaff(
  db: Db,
  input: { name: string; email: string; password: string; resetPassword?: boolean },
): Promise<"created" | "reset"> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!email || !name) throw new Error("A name and an email are required.");
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const [existing] = await db
    .select({ id: schema.staffUsers.id })
    .from(schema.staffUsers)
    .where(eq(schema.staffUsers.email, email));
  if (existing && !input.resetPassword) {
    throw new StaffExistsError(
      `${email} already has an account. Pass --reset-password to change it.`,
    );
  }
  await seedStaff(db, [{ name, email }], input.password);
  if (existing) {
    // A reset ends the old sessions, so a lost password can't stay signed in.
    await db.delete(schema.staffSessions).where(eq(schema.staffSessions.userId, existing.id));
    return "reset";
  }
  return "created";
}

export interface StaffListItem {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  activeSessions: number;
}

/** Every staff account, oldest first. Never includes password hashes. */
export async function listStaff(db: Db): Promise<StaffListItem[]> {
  const users = await db
    .select({
      id: schema.staffUsers.id,
      name: schema.staffUsers.name,
      email: schema.staffUsers.email,
      createdAt: schema.staffUsers.createdAt,
    })
    .from(schema.staffUsers)
    .orderBy(schema.staffUsers.createdAt, schema.staffUsers.email);
  if (users.length === 0) return [];
  const sessions = await db
    .select({ userId: schema.staffSessions.userId, expiresAt: schema.staffSessions.expiresAt })
    .from(schema.staffSessions)
    .where(
      inArray(
        schema.staffSessions.userId,
        users.map((u) => u.id),
      ),
    );
  const now = Date.now();
  return users.map((u) => ({
    ...u,
    activeSessions: sessions.filter((s) => s.userId === u.id && s.expiresAt.getTime() > now).length,
  }));
}

/**
 * Deletes a staff account with its sessions and password. Tasks they marked
 * done keep the (now unknown) id. Returns false when there was no such email.
 */
export async function removeStaff(db: Db, emailInput: string): Promise<boolean> {
  const email = emailInput.trim().toLowerCase();
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: schema.staffUsers.id })
      .from(schema.staffUsers)
      .where(eq(schema.staffUsers.email, email));
    if (!user) return false;
    await tx.delete(schema.staffSessions).where(eq(schema.staffSessions.userId, user.id));
    await tx.delete(schema.staffAccounts).where(eq(schema.staffAccounts.userId, user.id));
    await tx.delete(schema.staffUsers).where(eq(schema.staffUsers.id, user.id));
    return true;
  });
}
