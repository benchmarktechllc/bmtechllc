import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";

const NAV = [
  { href: "/halvorsen/projects", label: "Projects" },
  { href: "/halvorsen/rfp", label: "RFP" },
  { href: "/halvorsen/subcontractors", label: "Subcontractors" },
];

export function SiteHeader() {
  const { brand } = getShowcaseCard("halvorsen");
  return (
    <header className="border-border border-b">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/halvorsen"
          translate="no"
          className="font-heading inline-flex min-h-11 items-center text-xl font-bold tracking-tight"
        >
          {brand}
        </Link>
        <nav aria-label="Primary">
          <ul className="flex flex-wrap gap-x-6">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
