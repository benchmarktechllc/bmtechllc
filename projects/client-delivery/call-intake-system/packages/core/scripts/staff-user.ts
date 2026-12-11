/**
 * Staff accounts, one per person (never shared, so "Mark done" shows who acted).
 *   pnpm staff:add --email <email> --name "<name>" [--reset-password]
 *   pnpm staff:list
 *   pnpm staff:remove --email <email>
 * In the web container: docker compose exec web sh -c 'cd /app/packages/core && node --import tsx scripts/staff-user.ts list'
 * Reads DATABASE_URL only. The password is typed at a hidden prompt (or piped on
 * stdin) and is never an argument, printed or logged.
 */
import { addStaff, createDb, listStaff, removeStaff, StaffExistsError } from "../src/db";
import { MIN_PASSWORD_LENGTH } from "../src/db/staff";
import { loadDbEnv } from "../src/env";
import { parseStaffArgs, readPassword } from "./staff-cli";

const command = process.argv[2];
if (command !== "add" && command !== "list" && command !== "remove") {
  console.error("Usage: staff-user.ts add|list|remove [options]");
  process.exit(2);
}

let exitCode = 0;
try {
  const args = parseStaffArgs(command, process.argv.slice(3));
  const conn = createDb(loadDbEnv().DATABASE_URL);
  try {
    if (command === "list") {
      const rows = await listStaff(conn.db);
      if (rows.length === 0) console.log("No staff accounts.");
      for (const r of rows) {
        console.log(
          `${r.email}\t${r.name}\tadded ${r.createdAt.toISOString().slice(0, 10)}\t${r.activeSessions} active session(s)`,
        );
      }
    } else if (command === "remove") {
      const removed = await removeStaff(conn.db, args.email!);
      console.log(
        removed ? `Removed ${args.email} and their sessions.` : `No account for ${args.email}.`,
      );
      if (!removed) exitCode = 1;
    } else {
      const password = await readPassword({
        prompt: `Password for ${args.email} (at least ${MIN_PASSWORD_LENGTH} characters): `,
        confirm: true,
      });
      const result = await addStaff(conn.db, {
        name: args.name!,
        email: args.email!,
        password,
        resetPassword: args.resetPassword,
      });
      console.log(
        result === "created"
          ? `Added ${args.name} <${args.email}>.`
          : `Reset the password for ${args.email} and ended their sessions.`,
      );
    }
  } finally {
    await conn.close();
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : "Failed.");
  if (err instanceof StaffExistsError) exitCode = 1;
  else exitCode = exitCode || 1;
}
process.exit(exitCode);
