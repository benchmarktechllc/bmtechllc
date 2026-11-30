import { profile } from "@/data/vance";

export function Certifications() {
  return (
    <section
      id="credentials"
      aria-labelledby="certifications-heading"
      className="scroll-mt-8"
    >
      <h2 id="certifications-heading" className="font-heading text-4xl">
        Certifications
      </h2>
      <ul className="mt-6 grid gap-6 sm:grid-cols-2">
        {profile.certifications.map((c) => (
          <li key={c.id} className="border-border border-t pt-4">
            <p className="font-medium">{c.name}</p>
            <p className="text-muted text-sm">
              {c.issuer}, {c.year}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
