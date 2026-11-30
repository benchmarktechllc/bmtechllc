import { Testimonials } from "@/components/shared/Testimonials";
import { testimonials } from "@/data/marrow";
import { BeforeAfterSection } from "./_components/BeforeAfterSection";
import { CtaBand } from "./_components/CtaBand";
import { GallerySection } from "./_components/GallerySection";
import { Hero } from "./_components/Hero";

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex flex-1 flex-col focus-visible:outline-none"
    >
      <Hero />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-20 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <BeforeAfterSection />
        <GallerySection />
        <section aria-labelledby="testimonials-heading">
          <h2
            id="testimonials-heading"
            className="font-heading text-3xl font-semibold"
          >
            What clients say
          </h2>
          <div className="mt-6">
            <Testimonials items={testimonials} />
          </div>
        </section>
        <CtaBand />
      </div>
    </main>
  );
}
