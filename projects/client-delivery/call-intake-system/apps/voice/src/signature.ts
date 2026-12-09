import type { FastifyRequest } from "fastify";
import twilio from "twilio";

/** TEMP for trial testing (Dec 9, Dante): TWILIO_SKIP_SIGNATURE=1 bypasses the check. Remove before the demo. */
const skipSignature = process.env.TWILIO_SKIP_SIGNATURE === "1";

/**
 * Base URL Twilio used to reach us. With a fixed hostname it comes from config;
 * with the quick tunnel it comes from the Host header (the tunnel keeps the public host).
 * A wrong host only makes the signature check fail: it can't make a forged request pass.
 */
export function publicBase(req: FastifyRequest, configured: string | undefined): string | null {
  if (configured) return configured;
  const host = req.headers.host;
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  return `https://${host}`;
}

function signatureHeader(req: FastifyRequest): string | null {
  const value = req.headers["x-twilio-signature"];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** HTTP webhooks: full URL as Twilio requested it, plus the form parameters. */
export function isValidWebhook(
  req: FastifyRequest,
  authToken: string,
  configuredBase: string | undefined,
): boolean {
  if (skipSignature) return true;
  const signature = signatureHeader(req);
  const base = publicBase(req, configuredBase);
  if (!signature || !base) return false;
  const params = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
    string,
    string
  >;
  return twilio.validateRequest(authToken, signature, base + req.url, params);
}

/**
 * WebSocket upgrade. Twilio's docs say "the request URL" but not whether it is the wss:// or
 * https:// form, so both are tried (each still needs the auth token). The matching form is
 * returned so the log shows which one Twilio uses, and the other can be dropped later.
 */
export function validWebSocketForm(
  req: FastifyRequest,
  authToken: string,
  configuredBase: string | undefined,
): "wss" | "https" | null {
  if (skipSignature) return "https";
  const signature = signatureHeader(req);
  const base = publicBase(req, configuredBase);
  if (!signature || !base) return null;
  const host = base.replace(/^https:\/\//, "");
  if (twilio.validateRequest(authToken, signature, `wss://${host}${req.url}`, {})) return "wss";
  if (twilio.validateRequest(authToken, signature, `https://${host}${req.url}`, {})) return "https";
  return null;
}
