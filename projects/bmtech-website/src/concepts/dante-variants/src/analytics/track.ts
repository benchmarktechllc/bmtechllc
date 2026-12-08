// track(event, props): builds { event, variant, ts, path, sessionId, viewport, props } and fans out to transports.
import { privacyMode } from "./env";
import { getSessionId, getUtm, viewport } from "./session";
import { httpTransport } from "./transports/http";
import { localTransport } from "./transports/local";
import { getVariant } from "./variant";
import type { Variant } from "../variant-path";

export type EventName =
  | "page_view" | "variant_assigned" | "cta_click" | "nav_click" | "demo_start" | "demo_complete" | "demo_approve"
  | "roi_start" | "roi_complete" | "roi_copy" | "assessment_start" | "assessment_step" | "assessment_complete"
  | "intake_start" | "intake_step" | "intake_submit" | "intake_details" | "schedule_open" | "schedule_confirm" | "industry_select"
  | "case_study_open" | "insight_open" | "scroll_depth";

export type EventProps = Record<string, string | number | boolean>;
export interface BmtEvent {
  event: EventName;
  variant: Variant;
  ts: number;
  path: string;
  sessionId: string;
  viewport: "desktop" | "mobile";
  props: EventProps;
}

declare global {
  interface Window {
    __bmtEvents?: BmtEvent[];
  }
}

export function track(event: EventName, props: EventProps = {}, variant?: Variant): BmtEvent {
  const clean: EventProps = {};
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null) clean[k] = v;
  const e: BmtEvent = {
    event,
    variant: variant ?? getVariant(),
    ts: Date.now(),
    path: window.location.pathname,
    sessionId: getSessionId(),
    viewport: viewport(),
    props: { ...getUtm(), ...clean },
  };
  localTransport(e);
  if (!privacyMode()) httpTransport(e);
  return e;
}
