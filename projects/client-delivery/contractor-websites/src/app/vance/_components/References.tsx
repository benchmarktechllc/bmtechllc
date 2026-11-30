import { references } from "@/data/vance";

export function References() {
  return (
    <section
      id="references"
      aria-labelledby="references-heading"
      className="scroll-mt-8"
    >
      <h2 id="references-heading" className="font-heading text-4xl">
        References
      </h2>
      <ul className="mt-6 grid gap-6 md:grid-cols-3">
        {references.map((r) => (
          <li
            key={r.id}
            className="border-border bg-surface rounded-theme border p-5"
          >
            <p className="font-medium">{r.name}</p>
            <p className="text-muted text-sm">{r.role}</p>
            <p className="mt-3 text-sm">{r.relation}</p>
            <p className="text-muted mt-3 text-sm">
              Contact details on request
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
