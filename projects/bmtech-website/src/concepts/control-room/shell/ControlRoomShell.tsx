import type { ReactNode } from "react";
import { StatusBar } from "./StatusBar";

export function ControlRoomShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-cr-surface-raised focus:p-3"
      >
        Skip to content
      </a>
      <StatusBar />
      <main id="main" tabIndex={-1} className="mx-auto min-w-0 max-w-6xl outline-none">
        {children}
      </main>
    </>
  );
}
