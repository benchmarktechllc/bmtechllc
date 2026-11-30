import Link from "next/link";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { allSiteFonts } from "@/styles/fonts";
import type { ShowcaseCard as ShowcaseCardData } from "@/lib/types";

export function ShowcaseCard({ card }: { card: ShowcaseCardData }) {
  const titleId = `showcase-${card.site}-title`;
  return (
    <ThemeRoot
      site={card.site}
      fontClassName={allSiteFonts[card.site]}
      className="border-border rounded-theme shadow-theme flex h-full flex-col overflow-hidden border"
    >
      <div aria-hidden="true" className="bg-accent h-3" />
      <article
        aria-labelledby={titleId}
        className="flex flex-1 flex-col gap-4 p-6"
      >
        <div>
          <h2
            id={titleId}
            className="font-heading text-3xl leading-tight break-words"
          >
            {card.brand}
          </h2>
          <p className="text-muted mt-2 text-sm">{card.typeTag}</p>
        </div>
        <p className="text-lg">{card.styleName}</p>
        <ul className="border-border divide-border divide-y border-y text-sm">
          {card.features.map((feature) => (
            <li key={feature} className="py-2">
              {feature}
            </li>
          ))}
        </ul>
        <Link
          href={`/${card.site}`}
          className="bg-accent text-accent-fg rounded-theme mt-auto inline-block self-start px-4 py-2 font-medium transition-opacity duration-(--motion-ms) hover:opacity-90 motion-reduce:transition-none"
        >
          Open demo<span className="sr-only"> of {card.brand}</span>
        </Link>
      </article>
    </ThemeRoot>
  );
}
