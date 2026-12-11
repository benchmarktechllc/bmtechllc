/**
 * Resets the demo to a clean start: deletes every call (with its turns,
 * consultations, callbacks, tasks and summaries), every lead and every slot,
 * generates fresh slots, and re-seeds the two staff users (password from
 * STAFF_SEED_PASSWORD). All of it is synthetic demo data.
 *
 * Usage: pnpm reseed           shows what would be deleted, changes nothing
 *        pnpm reseed --yes     deletes and re-seeds
 *
 * Run it only when no call is in progress. Never prints the password.
 */
import { parseArgs } from "node:util";
import { countDemoData, createDb, DEMO_STAFF, resetDemoData, seedStaff } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { loadSeedEnv } from "../src/env";

const { values } = parseArgs({ options: { yes: { type: "boolean", default: false } } });
const env = loadSeedEnv();
const conn = createDb(env.DATABASE_URL);
try {
  await runMigrations(conn.db);
  const before = await countDemoData(conn.db);
  console.log("current rows:", JSON.stringify(before));
  if (!values.yes) {
    console.log("dry run: nothing changed. Run `pnpm reseed --yes` to delete these and re-seed.");
  } else {
    const slots = await resetDemoData(conn.db);
    await seedStaff(conn.db, DEMO_STAFF, env.STAFF_SEED_PASSWORD);
    console.log("after reset:", JSON.stringify(await countDemoData(conn.db)));
    console.log(`slots generated: ${slots}`);
    for (const u of DEMO_STAFF) console.log(`staff user ready: ${u.name} <${u.email}>`);
    console.log("password: STAFF_SEED_PASSWORD from .env");
  }
} finally {
  await conn.close();
}
