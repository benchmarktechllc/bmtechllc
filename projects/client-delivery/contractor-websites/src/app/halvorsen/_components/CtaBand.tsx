import Link from "next/link";

export function CtaBand() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="bg-accent text-accent-fg grid gap-6 p-6 sm:p-10 lg:grid-cols-2"
    >
      <div>
        <h2 id="cta-heading" className="font-heading text-3xl font-bold">
          Planning a project in the five boroughs?
        </h2>
        <p className="mt-3 max-w-prose">
          Send us the scope and we will respond with a delivery approach and a
          preconstruction plan.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4 lg:justify-end">
        <Link
          href="/halvorsen/rfp"
          className="bg-accent-fg text-accent inline-flex min-h-11 items-center px-6 py-2 font-medium"
        >
          Send an RFP
        </Link>
        <Link
          href="/halvorsen/subcontractors"
          className="border-accent-fg text-accent-fg inline-flex min-h-11 items-center border px-6 py-2 font-medium"
        >
          Register as a subcontractor
        </Link>
      </div>
    </section>
  );
}
