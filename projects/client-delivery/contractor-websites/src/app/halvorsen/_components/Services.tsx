import { home } from "@/data/halvorsen";

export function Services() {
  return (
    <section aria-labelledby="services-heading">
      <h2 id="services-heading" className="font-heading text-3xl font-bold">
        What we do
      </h2>
      <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {home.services.map((s) => (
          <li key={s.id} className="border-accent border-t-4 pt-4">
            <h3 className="font-heading text-xl font-bold">{s.title}</h3>
            <p className="text-muted mt-2 leading-relaxed">{s.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
