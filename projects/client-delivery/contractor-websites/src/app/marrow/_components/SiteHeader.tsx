import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";

const NAV = [
  { href: "/marrow#before-after", label: "Before & after" },
  { href: "/marrow#gallery", label: "Gallery" },
  { href: "/marrow/estimate", label: "Estimate" },
];

export function SiteHeader() {
  const { brand } = getShowcaseCard("marrow");
  return (
    <header data-marrow-header className="bg-accent text-accent-fg">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-2 sm:px-6 lg:px-8">
        <Link
          href="/marrow"
          translate="no"
          className="font-heading inline-flex min-h-11 items-center gap-3 text-base font-semibold sm:text-lg"
        >
          <span
            aria-hidden="true"
            className="border-accent-fg relative block size-6 shrink-0 border-2"
          >
            <span className="bg-accent-fg absolute right-0 bottom-0 block size-3" />
          </span>
          {brand}
        </Link>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <nav aria-label="Primary">
            <ul className="flex flex-wrap gap-x-6">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    data-marrow-link
                    className="inline-flex min-h-11 items-center"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Link
            href="/marrow/consult"
            data-marrow-button
            className="border-accent-fg text-accent-fg hover:bg-accent-fg hover:text-accent inline-flex min-h-11 items-center border px-5 py-2 font-medium"
          >
            Book a consultation
          </Link>
        </div>
      </div>
    </header>
  );
}
