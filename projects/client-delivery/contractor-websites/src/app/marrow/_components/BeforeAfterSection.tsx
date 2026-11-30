import { BeforeAfterSlider } from "@/components/shared/BeforeAfterSlider";
import { beforeAfter } from "@/data/marrow";

export function BeforeAfterSection() {
  return (
    <section id="before-after" aria-labelledby="before-after-heading">
      <h2
        id="before-after-heading"
        className="font-heading text-3xl font-semibold"
      >
        Before and after
      </h2>
      <p className="text-muted mt-3 max-w-prose">
        Drag the handle, or focus it and use the arrow keys, to compare each
        room as we found it with the finished result.
      </p>
      <ul className="mt-8 grid gap-10 lg:grid-cols-2">
        {beforeAfter.map((pair) => (
          <li key={pair.id} className="flex flex-col gap-4">
            <BeforeAfterSlider
              before={pair.before}
              after={pair.after}
              label={pair.title}
            />
            <div>
              <h3 className="font-heading text-xl font-semibold">
                {pair.title}
              </h3>
              <p className="text-muted mt-1 max-w-prose">{pair.summary}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
