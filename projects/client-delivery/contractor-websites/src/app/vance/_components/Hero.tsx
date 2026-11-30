import Image from "next/image";
import Link from "next/link";
import { getShowcaseCard } from "@/data/showcase";
import { profile } from "@/data/vance";

export function Hero() {
  const { brand } = getShowcaseCard("vance");
  const { portrait, positioning } = profile;
  return (
    <section className="grid items-end gap-10 md:grid-cols-[1fr_18rem]">
      <div>
        <h1
          translate="no"
          className="font-heading text-5xl leading-none text-balance sm:text-7xl"
        >
          {brand}
        </h1>
        <p className="mt-6 max-w-xl text-xl leading-relaxed">{positioning}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Link
            href="/vance/book"
            className="bg-accent text-accent-fg rounded-theme inline-flex min-h-11 items-center px-5 py-2"
          >
            Book a consultation
          </Link>
          <a
            href="/vance/portfolio.pdf"
            download="teodor-vance-portfolio.pdf"
            className="underline underline-offset-4"
          >
            Download portfolio (PDF)
          </a>
        </div>
      </div>
      {portrait ? (
        <Image
          src={portrait.src}
          alt={portrait.alt}
          width={640}
          height={800}
          preload
          sizes="(min-width: 768px) 288px, 100vw"
          className="rounded-theme h-auto w-full max-w-72 md:max-w-none"
        />
      ) : null}
    </section>
  );
}
