import type { ReactNode } from "react";

export function SimulatedNotice({ children }: { children?: ReactNode }) {
  return (
    <div
      role="status"
      className="border-border bg-surface text-fg rounded-theme border p-4 text-sm"
    >
      <p>Simulated: nothing was sent or stored outside this browser.</p>
      {children}
    </div>
  );
}
