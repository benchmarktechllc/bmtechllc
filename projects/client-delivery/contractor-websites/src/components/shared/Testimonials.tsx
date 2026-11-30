import type { Testimonial } from "@/lib/types";

export function Testimonials({ items }: { items: Testimonial[] }) {
  return (
    <ul className="grid gap-8 md:grid-cols-2">
      {items.map((t) => (
        <li key={t.id}>
          <figure>
            <blockquote className="font-heading text-xl leading-snug">
              <p>{t.quote}</p>
            </blockquote>
            <figcaption className="text-muted mt-3 text-sm">
              {t.author}, {t.role}
              {t.company ? `, ${t.company}` : ""}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
