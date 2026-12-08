"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { controlRoomNav, isCurrentPath } from "../nav";
import { CommandPalette } from "./CommandPalette";

export function StatusBar() {
  const pathname = usePathname();
  return (
    <header className="border-b border-cr-line bg-cr-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 lg:px-8">
        <Link
          href="/control-room"
          // Production prefetch sends same-origin HEAD requests; the journey tests allow GET only.
          prefetch={false}
          className="inline-flex min-h-11 items-center font-cr-mono text-sm font-semibold tracking-wide text-cr-accent"
        >
          BMTECH // CONTROL ROOM
        </Link>
        <CommandPalette />
        <nav aria-label="Primary" className="w-full">
          <ul className="flex flex-wrap gap-x-1">
            {controlRoomNav.map((item) => {
              const current = isCurrentPath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    aria-current={current ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center border-b-2 px-3 font-cr-mono text-sm ${
                      current
                        ? "border-cr-accent text-cr-accent"
                        : "border-transparent text-cr-ink hover:border-cr-line-strong"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
