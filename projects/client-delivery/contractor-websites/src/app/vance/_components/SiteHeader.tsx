import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";

export function SiteHeader() {
  const { brand } = getShowcaseCard("vance");
  return (
    <header className="border-border flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b px-4 py-4 sm:px-6 print:hidden">
      <Link href="/vance" translate="no" className="font-heading text-2xl">
        {brand}
      </Link>
      <nav aria-label="Primary">
        <ul className="flex gap-6 text-sm">
          <li>
            <Link
              href="/vance#work"
              className="underline-offset-4 hover:underline"
            >
              Work
            </Link>
          </li>
          <li>
            <Link
              href="/vance#about"
              className="underline-offset-4 hover:underline"
            >
              About
            </Link>
          </li>
          <li>
            <Link
              href="/vance/book"
              className="underline-offset-4 hover:underline"
            >
              Book
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
