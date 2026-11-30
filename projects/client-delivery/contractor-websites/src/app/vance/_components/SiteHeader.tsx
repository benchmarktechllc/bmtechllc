import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";
import { BUTTON_ACCENT } from "./buttons";
import { HouseMark } from "./HouseMark";

export function SiteHeader() {
  const { brand } = getShowcaseCard("vance");
  return (
    <header className="border-border bg-bg text-fg border-b print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/vance"
          translate="no"
          className="font-heading flex min-h-11 items-center gap-2 text-xl font-semibold tracking-wide uppercase sm:text-2xl"
        >
          <HouseMark className="text-accent" />
          <span>{brand}</span>
        </Link>
        <nav
          aria-label="Primary"
          className="order-3 w-full sm:order-2 sm:w-auto"
        >
          <ul className="flex flex-wrap gap-x-1 gap-y-1 text-xs font-bold tracking-[0.12em] uppercase">
            {[
              ["Work", "/vance#work"],
              ["About", "/vance#about"],
              ["Credentials", "/vance#credentials"],
              ["References", "/vance#references"],
            ].map(([label, href]) => (
              <li key={label}>
                <Link
                  href={href}
                  className="hover:bg-surface inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href="/vance/book"
          className={`${BUTTON_ACCENT} order-2 sm:order-3`}
        >
          Book a consultation
        </Link>
      </div>
    </header>
  );
}
