"use client";

import { useSyncExternalStore } from "react";
import { demoKeysToClear } from "@/lib/demo-storage";
import type { SiteId } from "@/lib/types";

const subscribe = () => () => {};

export function ResetDemoButton({ scope }: { scope: SiteId | "all" }) {
  // false on the server and during hydration, true once mounted in the browser.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  function reset() {
    for (const key of demoKeysToClear(Object.keys(localStorage), scope)) {
      localStorage.removeItem(key);
    }
    location.reload();
  }

  return (
    <button
      type="button"
      disabled={!mounted}
      onClick={reset}
      className="border-border rounded-theme hover:bg-bg border px-3 print:hidden py-1 text-sm transition-colors duration-(--motion-ms) disabled:opacity-60 motion-reduce:transition-none"
    >
      Reset demo
    </button>
  );
}
