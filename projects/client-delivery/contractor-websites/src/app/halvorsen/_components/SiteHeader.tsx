import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";

const NAV = [
  { href: "/halvorsen/projects", label: "Projects" },
  { href: "/halvorsen/subcontractors", label: "Subcontractors" },
];

export function SiteHeader() {
  const { brand } = getShowcaseCard("halvorsen");
  return (
    <header className="border-border bg-bg text-fg border-b">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/halvorsen"
          translate="no"
          className="font-heading inline-flex min-h-11 items-center text-sm font-semibold tracking-[0.28em] uppercase sm:text-base"
        >
          {brand}
        </Link>
        <nav
          aria-label="Primary"
          className="order-3 w-full sm:order-2 sm:w-auto"
        >
          <ul className="text-muted flex flex-wrap gap-x-6">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:text-fg inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href="/halvorsen/rfp"
          className="bg-accent text-accent-fg order-2 inline-flex min-h-11 items-center px-5 py-2 font-medium sm:order-3"
        >
          RFP
        </Link>
      </div>
    </header>
  );
}
