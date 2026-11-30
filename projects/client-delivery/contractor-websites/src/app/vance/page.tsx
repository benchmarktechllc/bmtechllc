import Link from "next/link";
import { Testimonials } from "@/components/shared/Testimonials";
import { testimonials } from "@/data/vance";
import { About } from "./_components/About";
import { Certifications } from "./_components/Certifications";
import { Hero } from "./_components/Hero";
import { Portfolio } from "./_components/Portfolio";
import { References } from "./_components/References";
import { BUTTON_ACCENT } from "./_components/buttons";

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex w-full flex-1 flex-col focus-visible:outline-none"
    >
      <Hero />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-4 py-16 sm:gap-28 sm:px-6 sm:py-24 lg:px-8">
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
          className="border-accent bg-surface border-l-8 px-6 py-10 sm:px-10"
        >
          <h2 id="book-heading" className="font-heading text-4xl">
            Talk about your project
          </h2>
          <p className="mt-4 max-w-prose">
            Pick a time for a first conversation. I will ask about the house,
            the budget and the dates that matter to you.
          </p>
          <Link
            href="/vance/book"
            className={`${BUTTON_ACCENT} mt-6`}
            data-vance-offset="on-bg"
          >
            Book a consultation
          </Link>
        </section>
      </div>
    </main>
  );
}
