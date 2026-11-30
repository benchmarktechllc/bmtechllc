import Image from "next/image";
import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";
import { home } from "@/data/marrow";

export function Hero() {
  const { brand } = getShowcaseCard("marrow");
  const { headline, subhead, image } = home.hero;
  return (
    <section className="relative">
      <div className="relative h-[min(26rem,60svh)] sm:h-[30rem] lg:h-[40rem]">
        <div data-hero-media className="absolute inset-0">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            preload
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div aria-hidden="true" data-hero-scrim className="absolute inset-0" />
      </div>
      <div className="relative -mt-8 w-full lg:-mt-24">
        <div className="lg:ml-auto lg:w-[65%]">
          <div className="bg-accent text-accent-fg px-4 py-8 sm:px-8 lg:py-12 lg:pr-12 lg:pl-12 lg:text-right">
            <h1 className="font-heading text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              <span translate="no" className="sr-only">
                {brand}:{" "}
              </span>
              {headline.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h1>
            <p className="text-accent-fg mt-5 max-w-xl text-lg leading-relaxed lg:ml-auto">
              {subhead}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 px-4 pt-6 sm:px-8 lg:justify-end lg:pr-12">
            <Link
              href="/marrow/estimate"
              data-marrow-button
              className="bg-accent text-accent-fg border-accent hover:bg-fg hover:border-fg inline-flex min-h-11 items-center border px-6 py-2 font-medium"
            >
              Estimate your renovation
            </Link>
            <Link
              href="/marrow/consult"
              data-marrow-button
              className="border-accent text-accent hover:bg-accent hover:text-accent-fg inline-flex min-h-11 items-center border px-6 py-2 font-medium"
            >
              Book a consultation
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
