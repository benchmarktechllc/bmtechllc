import Link from "next/link";
import { FictionalNotice } from "@/components/shared/FictionalNotice";
import { getShowcaseCard } from "@/data/showcase";

export function SiteFooter() {
  const { brand } = getShowcaseCard("halvorsen");
  return (
    <footer className="border-border bg-surface mt-20 border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-start justify-between gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex max-w-prose flex-col gap-2">
          <p translate="no" className="font-heading text-xl font-bold">
            {brand}
          </p>
          <FictionalNotice />
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            <li>
              <Link
                href="/halvorsen/projects"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Projects
              </Link>
            </li>
            <li>
              <Link
                href="/halvorsen/rfp"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Request a proposal
              </Link>
            </li>
            <li>
              <Link
                href="/halvorsen/subcontractors"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Subcontractor registration
              </Link>
            </li>
            <li>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Showcase
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
