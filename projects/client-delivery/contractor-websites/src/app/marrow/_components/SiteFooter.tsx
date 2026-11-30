import Link from "next/link";
import { FictionalNotice } from "@/components/shared/FictionalNotice";
import { getShowcaseCard } from "@/data/showcase";

const LINKS = [
  { href: "/marrow#before-after", label: "Before & after" },
  { href: "/marrow#gallery", label: "Gallery" },
  { href: "/marrow/estimate", label: "Estimate" },
  { href: "/marrow/consult", label: "Book a consultation" },
  { href: "/", label: "Showcase" },
];

export function SiteFooter() {
  const { brand } = getShowcaseCard("marrow");
  return (
    <footer className="border-border bg-surface mt-20 border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-start justify-between gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex max-w-prose flex-col gap-2">
          <p translate="no" className="font-heading text-lg font-semibold">
            {brand}
          </p>
          <FictionalNotice />
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  data-marrow-link
                  className="inline-flex min-h-11 items-center"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
