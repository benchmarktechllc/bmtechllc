import Link from "next/link";

export function CtaBand() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="bg-accent text-accent-fg grid gap-6 p-6 sm:p-10 lg:grid-cols-2"
    >
      <div>
        <h2 id="cta-heading" className="font-heading text-3xl font-semibold">
          Planning a kitchen or bathroom?
        </h2>
        <p className="mt-3 max-w-prose">
          Price the room in a minute, then book a consultation and bring the
          estimate and photos of the space with you.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4 lg:justify-end">
        <Link
          href="/marrow/estimate"
          data-marrow-button
          className="bg-accent-fg text-accent inline-flex min-h-11 items-center border border-transparent px-6 py-2 font-medium"
        >
          Estimate your renovation
        </Link>
        <Link
          href="/marrow/consult"
          data-marrow-button
          className="border-accent-fg text-accent-fg hover:bg-accent-fg hover:text-accent inline-flex min-h-11 items-center border px-6 py-2 font-medium"
        >
          Book a consultation
        </Link>
      </div>
    </section>
  );
}
