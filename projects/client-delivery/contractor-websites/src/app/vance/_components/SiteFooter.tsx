import Link from "next/link";
import { FictionalNotice } from "@/components/shared/FictionalNotice";
import { getShowcaseCard } from "@/data/showcase";

export function SiteFooter() {
  const { brand } = getShowcaseCard("vance");
  return (
    <footer className="border-border bg-surface mt-16 border-t">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <p translate="no" className="font-heading text-xl">
            {brand}
          </p>
          <FictionalNotice />
        </div>
        <nav aria-label="Footer" className="print:hidden">
          <ul className="flex gap-6 text-sm">
            <li>
              <Link href="/vance#work" className="underline underline-offset-4">
                Work
              </Link>
            </li>
            <li>
              <Link href="/vance/book" className="underline underline-offset-4">
                Book a consultation
              </Link>
            </li>
            <li>
              <Link href="/" className="underline underline-offset-4">
                Showcase
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
