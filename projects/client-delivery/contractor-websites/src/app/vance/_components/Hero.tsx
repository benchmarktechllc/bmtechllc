import type { CSSProperties } from "react";
import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";
import { profile } from "@/data/vance";
import { BUTTON_OUTLINE_ON_ACCENT, BUTTON_PRIMARY } from "./buttons";
import { Eyebrow } from "./Eyebrow";
import { HazardStripe } from "./HazardStripe";
import { HeroStats } from "./HeroStats";

export function Hero() {
  const { brand } = getShowcaseCard("vance");
  const { hero, positioning } = profile;
  return (
    <section className="bg-accent text-accent-fg" data-vance-hero>
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-32">
        <Eyebrow>{hero.eyebrow}</Eyebrow>
        <h1 className="font-heading mt-7 max-w-4xl text-6xl leading-[0.86] font-bold tracking-tight uppercase sm:text-8xl lg:text-9xl">
          <span translate="no" className="sr-only">
            {brand}:{" "}
          </span>
          {hero.headline.map((line, i) => (
            <span
              key={line}
              className="block"
              style={{ "--vance-headline-line": i } as CSSProperties}
            >
              {line}
              {i < hero.headline.length - 1 ? " " : null}
            </span>
          ))}
        </h1>
        <p className="mt-7 max-w-2xl border-l-4 border-accent-fg pl-4 text-lg leading-relaxed sm:text-xl">
          {positioning}
        </p>
        <div className="mt-9 flex flex-wrap gap-4">
          <Link
            href="/vance/book"
            className={BUTTON_PRIMARY}
            data-vance-offset="on-accent"
          >
            Book a consultation
          </Link>
          <a
            href="/vance/portfolio.pdf"
            download="teodor-vance-portfolio.pdf"
            className={BUTTON_OUTLINE_ON_ACCENT}
          >
            Download portfolio (PDF)
          </a>
        </div>
        <div className="border-accent-fg/35 mt-14 border-t pt-7">
          <HeroStats stats={hero.stats} />
        </div>
      </div>
      <HazardStripe />
    </section>
  );
}
