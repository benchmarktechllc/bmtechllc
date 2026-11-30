import { Testimonials } from "@/components/shared/Testimonials";
import { testimonials } from "@/data/halvorsen";
import { CtaBand } from "./_components/CtaBand";
import { FeaturedProjects } from "./_components/FeaturedProjects";
import { Hero } from "./_components/Hero";
import { Services } from "./_components/Services";
import { StatsBand } from "./_components/StatsBand";

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex flex-1 flex-col focus-visible:outline-none"
    >
      <Hero />
      <StatsBand />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-16 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <Services />
        <FeaturedProjects />
        <section aria-labelledby="testimonials-heading">
          <h2
            id="testimonials-heading"
            className="font-heading text-3xl font-bold"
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
