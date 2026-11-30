import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";
import { home } from "@/data/halvorsen";
import "./hero.css";

export function Hero() {
  const { brand } = getShowcaseCard("halvorsen");
  const { eyebrow, headline, subhead, image } = home.hero;
  return (
    <section className="relative isolate flex min-h-[calc(100svh-14.5rem)] items-end overflow-hidden sm:min-h-[34rem] lg:min-h-[44rem]">
      <div data-hero-media className="absolute inset-0 -z-20">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          preload
          sizes="100vw"
          className="object-cover"
        />
      </div>
      <div
        aria-hidden="true"
        data-hero-scrim
        className="absolute inset-0 -z-10"
      />
      <div className="mx-auto w-full max-w-7xl px-4 pt-16 pb-24 sm:px-6 sm:pt-32 sm:pb-16 lg:px-8">
        <p className="text-fg max-w-prose text-sm font-medium tracking-[0.18em] uppercase">
          {eyebrow}
        </p>
        <h1 className="font-heading text-fg mt-4 max-w-4xl text-5xl leading-[1.04] font-semibold tracking-tight sm:text-7xl lg:max-w-[55%] lg:text-8xl">
          <span translate="no" className="sr-only">
            {brand}:{" "}
          </span>
          {headline.map((line, i) => (
            <span key={line}>
              <span
                data-hero-line
                className="block"
                style={{ "--line": i } as CSSProperties}
              >
                {line}
              </span>{" "}
            </span>
          ))}
        </h1>
        <p className="text-fg mt-6 max-w-xl text-lg leading-relaxed">
          {subhead}
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            href="/halvorsen/projects"
            className="bg-accent text-accent-fg inline-flex min-h-11 items-center px-6 py-2 font-medium"
          >
            View projects
          </Link>
          <Link
            href="/halvorsen/rfp"
            className="border-fg text-fg inline-flex min-h-11 items-center border px-6 py-2 font-medium"
          >
            Request a proposal
          </Link>
        </div>
      </div>
      <a
        href="#numbers"
        className="bg-bg text-fg absolute right-4 bottom-4 flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 px-3 py-2 text-xs tracking-[0.18em] uppercase sm:right-6 sm:bottom-6 lg:right-8 lg:bottom-8"
      >
        Scroll
        <span aria-hidden="true" className="bg-fg block h-8 w-px" />
      </a>
    </section>
  );
}
