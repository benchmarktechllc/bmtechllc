import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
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
