import formbody from "@fastify/formbody";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyServerOptions } from "fastify";
import { greeting } from "@intake/core/greeting";
import { handleRelay, type SessionFactory } from "./relay";
import { isValidWebhook, publicBase, validWebSocketForm } from "./signature";
import { connectTwiml, hangupTwiml } from "./twiml";

export interface CallStore {
  /** Creates (or finds) the call row and returns its id. */
  startCall(input: { callSid: string; callerNumber: string | null }): Promise<string>;
  recordCallEnd(callSid: string): Promise<void>;
}

export interface AppOptions {
  authToken: string;
  publicBaseUrl: string | undefined;
  store: CallStore;
  openSession: SessionFactory;
  /** Test hook: how long the closing reply takes to speak. */
  speechMs?: (text: string) => number;
  /** Caller silence that ends the call with the fallback line (default SILENCE_MS). */
  silenceMs?: number;
  logger?: FastifyServerOptions["logger"];
}

const ENDED_STATUSES = new Set(["completed", "busy", "failed", "no-answer", "canceled"]);

export async function buildApp(opts: AppOptions) {
  const app = Fastify({ logger: opts.logger ?? false });
  await app.register(formbody);
  await app.register(websocket);

  const rejectUnsigned = (route: string) => (req: Parameters<typeof isValidWebhook>[0]) => {
    if (isValidWebhook(req, opts.authToken, opts.publicBaseUrl)) return true;
    req.log.warn({ route }, "rejected request: invalid or missing Twilio signature");
    return false;
  };

  app.get("/health", async () => ({ ok: true }));

  const twimlOk = rejectUnsigned("/twiml");
  app.post("/twiml", async (req, reply) => {
    if (!twimlOk(req)) return reply.code(403).send();
    const base = publicBase(req, opts.publicBaseUrl)!;
    return reply.type("text/xml").send(connectTwiml({ base, greeting: greeting() }));
  });

  const connectActionOk = rejectUnsigned("/connect-action");
  app.post("/connect-action", async (req, reply) => {
    if (!connectActionOk(req)) return reply.code(403).send();
    const body = (req.body ?? {}) as Record<string, string | undefined>;
    req.log.info(
      {
        callSid: body.CallSid,
        sessionStatus: body.SessionStatus,
        errorCode: body.ErrorCode,
      },
      "connect action",
    );
    return reply.type("text/xml").send(hangupTwiml());
  });

  const statusOk = rejectUnsigned("/call-status");
  app.post("/call-status", async (req, reply) => {
    if (!statusOk(req)) return reply.code(403).send();
    const body = (req.body ?? {}) as Record<string, string | undefined>;
    req.log.info({ callSid: body.CallSid, callStatus: body.CallStatus }, "call status");
    if (body.CallSid && body.CallStatus && ENDED_STATUSES.has(body.CallStatus)) {
      await opts.store.recordCallEnd(body.CallSid);
    }
    return reply.code(204).send();
  });

  app.get(
    "/relay",
    {
      websocket: true,
      preValidation: async (req, reply) => {
        const form = validWebSocketForm(req, opts.authToken, opts.publicBaseUrl);
        if (!form) {
          req.log.warn(
            { route: "/relay" },
            "rejected upgrade: invalid or missing Twilio signature",
          );
          return reply.code(403).send();
        }
        req.log.info({ signatureUrlForm: form }, "relay upgrade accepted");
      },
    },
    (socket, req) =>
      handleRelay(
        socket,
        {
          store: opts.store,
          openSession: opts.openSession,
          speechMs: opts.speechMs,
          silenceMs: opts.silenceMs,
        },
        req.log,
      ),
  );

  return app;
}
