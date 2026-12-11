/**
 * Creates (or resets the password of) the two demo staff users.
 * Usage: pnpm seed:staff. Reads DATABASE_URL and STAFF_SEED_PASSWORD from .env.
 * Never prints the password.
 */
import { createDb, DEMO_STAFF, seedStaff } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { loadSeedEnv } from "../src/env";

const env = loadSeedEnv();
const conn = createDb(env.DATABASE_URL);
try {
  await runMigrations(conn.db);
  await seedStaff(conn.db, DEMO_STAFF, env.STAFF_SEED_PASSWORD);
  for (const u of DEMO_STAFF) console.log(`staff user ready: ${u.name} <${u.email}>`);
  console.log("password: STAFF_SEED_PASSWORD from .env");
} finally {
  await conn.close();
}
