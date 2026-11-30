import type { ReactNode } from "react";

/**
 * Persistent polite live region. Mount it before any notice appears so screen
 * readers announce the notice when it is added.
 */
export function SimulatedNoticeRegion({ children }: { children?: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {children}
    </div>
  );
}

/** The notice itself. Render it inside a SimulatedNoticeRegion. */
export function SimulatedNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="border-border bg-surface text-fg rounded-theme border p-4 text-sm">
      <p>Simulated: nothing was sent or stored outside this browser.</p>
      {children}
    </div>
  );
}
