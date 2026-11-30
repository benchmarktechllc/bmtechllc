import Link from "next/link";
import { Testimonials } from "@/components/shared/Testimonials";
import { testimonials } from "@/data/vance";
import { About } from "./_components/About";
import { Certifications } from "./_components/Certifications";
import { Hero } from "./_components/Hero";
import { Portfolio } from "./_components/Portfolio";
import { References } from "./_components/References";

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-20 px-4 py-12 focus-visible:outline-none sm:gap-28 sm:px-6 sm:py-20"
    >
      <Hero />
      <About />
      <Portfolio />
      <Certifications />
      <section aria-labelledby="testimonials-heading">
        <h2 id="testimonials-heading" className="font-heading text-4xl">
          Testimonials
        </h2>
        <div className="mt-6">
          <Testimonials items={testimonials} />
        </div>
      </section>
      <References />
      <section
        aria-labelledby="book-heading"
        className="border-border border-t pt-10"
      >
        <h2 id="book-heading" className="font-heading text-4xl">
          Talk about your project
        </h2>
        <p className="mt-4 max-w-prose">
          Pick a time for a first conversation. I will ask about the house, the
          budget and the dates that matter to you.
        </p>
        <Link
          href="/vance/book"
          className="bg-accent text-accent-fg rounded-theme mt-6 inline-flex min-h-11 items-center px-5 py-2"
        >
          Book a consultation
        </Link>
      </section>
    </main>
  );
}
