/**
 * Text simulator: `pnpm sim [--from +15550100199 | --blocked] [--at 2026-12-13T01:00:00Z] [--model haiku] [--keep]`.
 * Type as the caller; the assistant's reply streams back. Same engine as the phone.
 * Needs DATABASE_URL and ANTHROPIC_API_KEY (read from .env). Use made-up details only.
 */
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { createDb, generateSlots, getCallBySid, recordCallStart } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { loadEngineEnv } from "../src/env";
import { anthropicClient, CallSession, liveModel } from "../src/engine";
import { greeting } from "../src/greeting";
import { cleanup, loadCallAndLead } from "./harness";

const { values } = parseArgs({
  options: {
    from: { type: "string", default: "+15550100199" },
    blocked: { type: "boolean", default: false },
    at: { type: "string" },
    model: { type: "string", default: "sonnet" },
    keep: { type: "boolean", default: false },
  },
});

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const env = loadEngineEnv();
const conn = createDb(env.DATABASE_URL);
await runMigrations(conn.db);
await generateSlots(conn.db, values.at ? new Date(values.at) : new Date());

const callSid = `SIM-${randomUUID()}`;
const callerNumber = values.blocked ? null : values.from;
await recordCallStart(conn.db, { callSid, callerNumber });
const call = (await getCallBySid(conn.db, callSid))!;

const log = {
  info: (o: object) => {
    const r = o as { tool?: string; firstTextMs?: number | null; cacheReadTokens?: number };
    if (r.tool) console.log(dim(`  [tool ${r.tool}]`));
    else if ("firstTextMs" in r)
      console.log(dim(`  [first text ${r.firstTextMs} ms, cache read ${r.cacheReadTokens}]`));
  },
  warn: (o: object, msg: string) => console.log(dim(`  [warn ${msg} ${JSON.stringify(o)}]`)),
  error: (o: object, msg: string) => console.log(dim(`  [error ${msg} ${JSON.stringify(o)}]`)),
};

const session = new CallSession({
  db: conn.db,
  callId: call.id,
  callSid,
  callerNumber,
  client: anthropicClient(),
  config: liveModel(values.model),
  log,
  ...(values.at && { now: () => new Date(values.at!) }),
});
await session.start();

console.log(dim(`Call ${callSid}, caller ID ${callerNumber ?? "blocked"}. Ctrl+D hangs up.\n`));
console.log(`AI: ${greeting()}`);

const rl = createInterface({ input: process.stdin, output: process.stdout });
try {
  while (!session.ended) {
    let line: string;
    try {
      line = (await rl.question("\nYou: ")).trim();
    } catch {
      break; // Ctrl+D
    }
    if (!line) continue;
    process.stdout.write("AI: ");
    await session.handleCallerTurn(line, { onText: (d) => process.stdout.write(d) });
    process.stdout.write("\n");
  }
} finally {
  rl.close();
  await session.finish();
  const { call: saved, lead } = await loadCallAndLead({ db: conn.db, callId: call.id } as never);
  console.log(dim("\n--- call record ---"));
  console.log(
    dim(
      JSON.stringify(
        {
          outcome: saved?.outcome,
          practiceArea: saved?.practiceArea,
          matter: saved?.matterDescription,
          lead: lead && { name: lead.name, phone: lead.phone, email: lead.email },
        },
        null,
        2,
      ),
    ),
  );
  if (!values.keep) await cleanup(conn.db, [call.id]);
  await conn.close();
}
