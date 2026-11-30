import { home } from "@/data/halvorsen";

export function StatsBand() {
  return (
    <section
      id="numbers"
      aria-label="Halvorsen Pierce in numbers"
      className="border-border border-y"
    >
      <ul className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
        {home.stats.map((s) => (
          <li
            key={s.label}
            className="border-border flex flex-col gap-1 border-l px-4 py-6 first:border-l-0 sm:px-6 lg:px-8"
          >
            <span className="font-heading text-4xl font-medium tabular-nums sm:text-5xl">
              {s.value}
            </span>
            <span className="text-muted">{s.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
