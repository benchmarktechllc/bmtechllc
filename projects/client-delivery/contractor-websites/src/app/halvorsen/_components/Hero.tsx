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
    <section className="relative isolate flex min-h-[34rem] items-end overflow-hidden lg:min-h-[40rem]">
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
        className="from-bg via-bg/70 absolute inset-0 -z-10 bg-linear-to-t to-transparent"
      />
      <div className="mx-auto w-full max-w-7xl px-4 pt-32 pb-12 sm:px-6 sm:pb-16 lg:px-8">
        <p className="max-w-prose text-lg">{eyebrow}</p>
        <h1 className="font-heading mt-4 max-w-4xl text-5xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-7xl lg:text-8xl">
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
        <p className="mt-6 max-w-2xl text-lg leading-relaxed">{subhead}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            href="/halvorsen/rfp"
            className="bg-accent text-accent-fg inline-flex min-h-11 items-center px-6 py-2 font-medium"
          >
            Request a proposal
          </Link>
          <Link
            href="/halvorsen/projects"
            className="border-fg inline-flex min-h-11 items-center border px-6 py-2 font-medium"
          >
            See our projects
          </Link>
        </div>
      </div>
    </section>
  );
}
