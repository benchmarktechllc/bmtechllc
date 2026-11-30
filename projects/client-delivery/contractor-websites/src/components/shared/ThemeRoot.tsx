import type { ReactNode } from "react";
import type { SiteId } from "@/lib/types";

export function ThemeRoot({
  site,
  fontClassName,
  className = "",
  children,
}: {
  site: SiteId;
  /** next/font variable classes for this site; supplied by the site layout. */
  fontClassName: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-theme={site}
      className={`${fontClassName} bg-bg text-fg font-sans ${className}`.trim()}
    >
      {children}
    </div>
  );
}
