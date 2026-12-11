import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createStaffAuth } from "../src/auth";
import { createDb, schema, seedStaff } from "../src/db";
import { runMigrations } from "../src/db/migrate";

// Seeded staff can sign in with email and password; nobody can sign up. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("staff sign-in (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const email = `seed-${randomUUID()}@gavelhead.test`;
  const password = "first-password-123";
  const auth = () =>
    createStaffAuth(db(), {
      secret: "test-secret-test-secret-test-secret-0",
      baseURL: "http://localhost:3000",
    });

  beforeAll(async () => {
    await runMigrations(db());
  });

  afterAll(async () => {
    await db().delete(schema.staffUsers).where(eq(schema.staffUsers.email, email));
    await db()
      .delete(schema.staffUsers)
      .where(eq(schema.staffUsers.email, `new-${email}`));
    await conn!.close();
  });

  it("signs in a seeded user and returns a session", async () => {
    await seedStaff(db(), [{ name: "Seed Staffer", email }], password);
    const res = await auth().api.signInEmail({ body: { email, password }, asResponse: true });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("better-auth.session_token=");
    const session = await auth().api.getSession({
      headers: new Headers({ cookie: cookie.split(";")[0]! }),
    });
    expect(session?.user.name).toBe("Seed Staffer");
  });

  it("refuses a wrong password", async () => {
    const res = await auth().api.signInEmail({
      body: { email, password: "wrong-password-123" },
      asResponse: true,
    });
    expect(res.status).toBe(401);
  });

  it("re-seeding resets the password without a second user", async () => {
    const first = await seedStaff(db(), [{ name: "Seed Staffer", email }], "second-password-123");
    const again = await seedStaff(db(), [{ name: "Seed Staffer", email }], "second-password-123");
    expect(again.get(email)).toBe(first.get(email));
    const old = await auth().api.signInEmail({ body: { email, password }, asResponse: true });
    expect(old.status).toBe(401);
    const res = await auth().api.signInEmail({
      body: { email, password: "second-password-123" },
      asResponse: true,
    });
    expect(res.status).toBe(200);
  });

  it("has sign-up turned off", async () => {
    const res = await auth().api.signUpEmail({
      body: { email: `new-${email}`, password: "some-password-123", name: "Not Staff" },
      asResponse: true,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    const rows = await db()
      .select()
      .from(schema.staffUsers)
      .where(eq(schema.staffUsers.email, `new-${email}`));
    expect(rows).toHaveLength(0);
  });
});
