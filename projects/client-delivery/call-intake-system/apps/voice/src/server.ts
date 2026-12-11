import {
  createDb,
  generateSlots,
  getCallBySid,
  recordCallEnd,
  resolveOutcome,
  startCall,
} from "@intake/core/db";
import {
  anthropicClient,
  CallSession,
  failingModelClient,
  isFaultCaller,
} from "@intake/core/engine";
import { anthropicSummaryClient, summarizeCall } from "@intake/core/summary";
import { runMigrations } from "@intake/core/migrate";
import { loadVoiceEnv } from "@intake/core/env";
import { buildApp } from "./app";

const env = loadVoiceEnv();
const { db, close } = createDb(env.DATABASE_URL);
await runMigrations(db);
// Reads ANTHROPIC_API_KEY, which loadVoiceEnv has checked.
const client = anthropicClient();
const summaryClient = anthropicSummaryClient();

const app = await buildApp({
  authToken: env.TWILIO_AUTH_TOKEN,
  publicBaseUrl: env.PUBLIC_BASE_URL,
  logger: { level: env.LOG_LEVEL },
  store: {
    startCall: (input) => startCall(db, input),
    recordCallEnd: (callSid) => recordCallEnd(db, callSid),
  },
  openSession: ({ callId, callSid, callerNumber, log }) => {
    const fault = isFaultCaller(callerNumber, env.FAULT_MODEL_FAILURE_FROM);
    if (fault) log.warn({ callSid }, "fault: simulated model failure for this call (demo switch)");
    return new CallSession({
      db,
      callId,
      callSid,
      callerNumber,
      client: fault ? failingModelClient : client,
      log,
      fallbackFile: env.FALLBACK_TASKS_FILE,
    });
  },
  summaries: {
    fromConversation: ({ callId, callSid, conversation, log }) =>
      summarizeCall({ db, client: summaryClient, log, callId, callSid, conversation }),
    backstop: async (callSid, log) => {
      const call = await getCallBySid(db, callSid);
      if (!call) {
        log.info("summary: backstop found no call row");
        return;
      }
      // The relay never finished this call (e.g. a restart): no outcome was resolved yet.
      const outcome = await resolveOutcome(db, { callId: call.id, endedByAssistant: false });
      log.info({ outcome }, "summary: backstop outcome");
      await summarizeCall({
        db,
        client: summaryClient,
        log,
        callId: call.id,
        callSid,
        conversation: null,
      });
    },
  },
});

// Consultation slots: at startup and daily. Idempotent, so restarts and overlaps are harmless.
const refreshSlots = async () => {
  try {
    const added = await generateSlots(db);
    app.log.info({ added }, "slots: generated");
  } catch (err) {
    app.log.error(
      { errName: err instanceof Error ? err.name : typeof err },
      "slots: generation failed",
    );
  }
};
await refreshSlots();
if (env.FAULT_MODEL_FAILURE_FROM) {
  // The number itself is not logged.
  app.log.warn("fault: FAULT_MODEL_FAILURE_FROM is set (demo only; remove after the demo)");
}
const slotTimer = setInterval(() => void refreshSlots(), 24 * 60 * 60 * 1000);
slotTimer.unref();

const shutdown = async () => {
  clearInterval(slotTimer);
  await app.close();
  await close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
