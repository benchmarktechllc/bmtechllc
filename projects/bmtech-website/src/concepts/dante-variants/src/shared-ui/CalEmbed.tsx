import { useEffect, useRef } from "react";
import { SCHEDULING_URL } from "../content/config";
import { CALL_LABEL } from "../content/conversation";
import { track } from "../analytics/track";
import "./shared.css";

/**
 * The ONLY scheduler: an inline Cal.com embed (one iframe, no embed script, no API calls). Render it only after the lead is saved.
 * Tests stub https://cal.com/**. Fires schedule_open { mode: "embed" } once when shown.
 */
export function CalEmbed({ className, height = 680 }: { className?: string; height?: number }) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    track("schedule_open", { mode: "embed" });
  }, []);
  const src = `${SCHEDULING_URL}?embed=true&layout=month_view`;
  return (
    <div className={`bmt-cal${className ? " " + className : ""}`} data-testid="cal-embed">
      <iframe className="bmt-cal__frame" data-testid="cal-embed-frame" title={`Book a ${CALL_LABEL} call with BMTech`} src={src} loading="lazy" style={{ height }} />
    </div>
  );
}
