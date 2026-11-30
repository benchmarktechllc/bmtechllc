import type { VanceStat } from "@/lib/types";

export function HeroStats({ stats }: { stats: VanceStat[] }) {
  return (
    <ul aria-label="At a glance" className="flex flex-wrap gap-y-4">
      {stats.map((s, i) => (
        <li
          key={s.label}
          className={`border-accent-fg flex flex-col pr-6 ${i > 0 ? "border-l-2 pl-6" : ""}`}
        >
          <span className="font-heading text-3xl leading-none font-bold sm:text-4xl">
            {s.value}
          </span>
          <span className="mt-1 text-xs font-medium tracking-[0.14em] uppercase">
            {s.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
