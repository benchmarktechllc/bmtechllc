import { randomUUID } from "node:crypto";
import { PassThrough } from "node:stream";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";
import { createStaffAuth } from "../src/auth";
import { createDb, DEMO_STAFF, schema, seedStaff } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import {
  addStaff,
  listStaff,
  MIN_PASSWORD_LENGTH,
  removeStaff,
  StaffExistsError,
} from "../src/db/staff";
import { parseStaffArgs, readPassword } from "../scripts/staff-cli";

describe("staff:add arguments", () => {
  it("parses add, list and remove", () => {
    expect(parseStaffArgs("add", ["--email", "A@B.test", "--name", "Ann Lee"])).toEqual({
      email: "a@b.test",
      name: "Ann Lee",
      resetPassword: false,
    });
    expect(
      parseStaffArgs("add", ["--email", "a@b.test", "--name", "Ann", "--reset-password"]),
    ).toMatchObject({
      resetPassword: true,
    });
    expect(parseStaffArgs("remove", ["--email", "a@b.test"])).toMatchObject({ email: "a@b.test" });
    expect(parseStaffArgs("list", [])).toEqual({});
  });

  it("never takes a password from the command line", () => {
    for (const flag of ["--password", "--pass", "--pw", "--password=abc"]) {
      expect(() =>
        parseStaffArgs("add", ["--email", "a@b.test", "--name", "A", flag, "x"]),
      ).toThrow(/password/i);
    }
  });

  it("requires a valid email, and a name for add", () => {
    expect(() => parseStaffArgs("add", ["--name", "A"])).toThrow(/--email/);
    expect(() => parseStaffArgs("add", ["--email", "not-an-email", "--name", "A"])).toThrow(
      /email/i,
    );
    expect(() => parseStaffArgs("add", ["--email", "a@b.test"])).toThrow(/--name/);
  });
});

describe("password input", () => {
  it("reads the first line from piped stdin", async () => {
    const input = new PassThrough();
    input.end("a-long-enough-password\nignored\n");
    expect(await readPassword({ input, prompt: "pw", confirm: false })).toBe(
      "a-long-enough-password",
    );
  });

  it("rejects an empty stdin", async () => {
    const input = new PassThrough();
    input.end("");
    await expect(readPassword({ input, prompt: "pw", confirm: false })).rejects.toThrow(
      /password/i,
    );
  });

  it("prompts twice on a terminal without echoing, and refuses a mismatch", async () => {
    const fake = (typed: string[]) => {
      const input = new PassThrough() as PassThrough & { isTTY: boolean; setRawMode: () => void };
      input.isTTY = true;
      input.setRawMode = () => {};
      const output = new PassThrough();
      let seen = "";
      output.on("data", (d: Buffer) => (seen += d.toString()));
      queueMicrotask(() => {
        for (const t of typed) input.write(t);
      });
      return { input, output, seen: () => seen };
    };
    const ok = fake(["secret-password-1\r", "secret-password-1\r"]);
    expect(
      await readPassword({
        input: ok.input,
        output: ok.output,
        prompt: "Password: ",
        confirm: true,
      }),
    ).toBe("secret-password-1");
    expect(ok.seen()).not.toContain("secret-password-1");
    const bad = fake(["secret-password-1\r", "other-password-22\r"]);
    await expect(
      readPassword({ input: bad.input, output: bad.output, prompt: "Password: ", confirm: true }),
    ).rejects.toThrow(/match/i);
  });

  it("handles backspace", async () => {
    const input = new PassThrough() as PassThrough & { isTTY: boolean; setRawMode: () => void };
    input.isTTY = true;
    input.setRawMode = () => {};
    queueMicrotask(() => input.write("abcX\u007f\r"));
    expect(
      await readPassword({ input, output: new PassThrough(), prompt: "p", confirm: false }),
    ).toBe("abc");
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("staff accounts (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const tag = randomUUID().slice(0, 8);
  const email = `ann-${tag}@example.test`;
  const other = `bob-${tag}@example.test`;
  const password = "correct-horse-battery-1";
  const auth = () =>
    createStaffAuth(db(), {
      secret: "test-secret-test-secret-test-secret-0",
      baseURL: "http://localhost:3000",
    });
  const signIn = (e: string, p: string) =>
    auth().api.signInEmail({ body: { email: e, password: p }, asResponse: true });

  beforeAll(async () => {
    await runMigrations(db());
  });

  afterAll(async () => {
    await db()
      .delete(schema.staffUsers)
      .where(like(schema.staffUsers.email, `%-${tag}@example.test`));
    await conn!.close();
  });

  it("adds one account per person who can sign in", async () => {
    expect(await addStaff(db(), { name: "Ann Lee", email, password })).toBe("created");
    expect((await signIn(email, password)).status).toBe(200);
  });

  it("refuses an existing email unless asked to reset", async () => {
    await expect(
      addStaff(db(), { name: "Ann Lee", email, password: "another-password-22" }),
    ).rejects.toBeInstanceOf(StaffExistsError);
    expect((await signIn(email, password)).status).toBe(200);
    expect(
      await addStaff(db(), {
        name: "Ann Lee",
        email: email.toUpperCase(),
        password: "another-password-22",
        resetPassword: true,
      }),
    ).toBe("reset");
    expect((await signIn(email, password)).status).toBe(401);
    expect((await signIn(email, "another-password-22")).status).toBe(200);
  });

  it("refuses a short password", async () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
    await expect(addStaff(db(), { name: "Bob", email: other, password: "short" })).rejects.toThrow(
      /at least 12/,
    );
  });

  it("lists staff without password hashes", async () => {
    await addStaff(db(), { name: "Bob Ray", email: other, password });
    const rows = await listStaff(db());
    const mine = rows.filter((r) => r.email === email || r.email === other);
    expect(mine.map((r) => r.name).sort()).toEqual(["Ann Lee", "Bob Ray"]);
    expect(JSON.stringify(rows)).not.toMatch(/password|\$|scrypt/i);
  });

  it("removes a person and ends their sessions", async () => {
    const res = await signIn(other, password);
    expect(res.status).toBe(200);
    const [user] = await db()
      .select()
      .from(schema.staffUsers)
      .where(eq(schema.staffUsers.email, other));
    const before = await db()
      .select()
      .from(schema.staffSessions)
      .where(eq(schema.staffSessions.userId, user!.id));
    expect(before.length).toBeGreaterThan(0);
    expect(await removeStaff(db(), other)).toBe(true);
    expect(
      await db()
        .select()
        .from(schema.staffSessions)
        .where(eq(schema.staffSessions.userId, user!.id)),
    ).toHaveLength(0);
    expect(
      await db()
        .select()
        .from(schema.staffAccounts)
        .where(eq(schema.staffAccounts.userId, user!.id)),
    ).toHaveLength(0);
    expect((await signIn(other, password)).status).toBe(401);
    expect(await removeStaff(db(), other)).toBe(false);
  });

  it("lets a signed-in person change their own password, ending their other sessions", async () => {
    const first = await signIn(email, "another-password-22");
    const cookie = (first.headers.get("set-cookie") ?? "").split(";")[0]!;
    const second = await signIn(email, "another-password-22");
    const otherCookie = (second.headers.get("set-cookie") ?? "").split(";")[0]!;
    await auth().api.changePassword({
      body: {
        currentPassword: "another-password-22",
        newPassword: "changed-password-333",
        revokeOtherSessions: true,
      },
      headers: new Headers({ cookie }),
    });
    expect((await signIn(email, "another-password-22")).status).toBe(401);
    expect((await signIn(email, "changed-password-333")).status).toBe(200);
    expect(
      await auth().api.getSession({ headers: new Headers({ cookie: otherCookie }) }),
    ).toBeNull();
    await expect(
      auth().api.changePassword({
        body: { currentPassword: "wrong-password-0000", newPassword: "changed-password-444" },
        headers: new Headers({ cookie }),
      }),
    ).rejects.toThrow();
    await addStaff(db(), {
      name: "Ann Lee",
      email,
      password: "another-password-22",
      resetPassword: true,
    });
  });

  it("re-seeding the demo users leaves other staff alone", async () => {
    await seedStaff(db(), DEMO_STAFF, "demo-password-12345");
    expect((await signIn(email, "another-password-22")).status).toBe(200);
    expect((await listStaff(db())).some((r) => r.email === email)).toBe(true);
  });
});
