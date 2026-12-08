import Link from "next/link";
import type { ReactNode } from "react";
import { MobileDrawer } from "./MobileDrawer";
import { RailNav } from "./RailNav";

const Brand = () => (
  <Link href="/blueprint" prefetch={false} className="font-bp-serif text-xl font-bold">
    BMTech <span className="font-bp-sans text-base font-semibold text-bp-ink-muted">Blueprint</span>
  </Link>
);

export function BlueprintShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-bp-paper-raised focus:p-3"
      >
        Skip to content
      </a>
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[var(--bp-space-rail)_minmax(0,1fr)]">
        <header className="flex items-center justify-between border-b border-bp-rule bg-bp-paper px-5 py-5 lg:hidden">
          <Brand />
          <MobileDrawer />
        </header>
        <aside className="hidden border-r border-bp-rule lg:block">
          <div className="lg:sticky lg:top-0 lg:max-h-dvh lg:overflow-y-auto lg:p-6">
            <Brand />
            <RailNav className="mt-8" />
          </div>
        </aside>
        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>
    </>
  );
}
