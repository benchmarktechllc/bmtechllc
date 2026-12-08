"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { blueprintNav, isCurrentPath } from "../nav";

export function RailNav({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Contents" className={className}>
      <ol className="space-y-1">
        {blueprintNav.map((item) => {
          const current = isCurrentPath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                // Production prefetch sends same-origin HEAD requests; the journey tests allow GET only.
                prefetch={false}
                aria-current={current ? "page" : undefined}
                onClick={onNavigate}
                className={`flex min-h-11 items-baseline gap-3 border-l-4 px-3 py-2 ${
                  current
                    ? "border-bp-accent text-bp-ink"
                    : "border-transparent text-bp-ink hover:border-bp-rule"
                }`}
              >
                <span className="font-bp-mono text-xs text-bp-ink-muted">{item.section}</span>
                <span className="font-bp-sans text-base font-semibold">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
