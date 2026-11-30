import type { Metadata } from "next";
import { getShowcaseCard } from "@/data/showcase";
import { photoCredits, profile, projects, references } from "@/data/vance";
import { ProjectCard } from "../../_components/ProjectCard";

export const metadata: Metadata = {
  title: "Portfolio (print)",
  robots: { index: false },
};

export default function Page() {
  const { brand } = getShowcaseCard("vance");
  const usedCredits = new Set(
    projects.flatMap((p) => p.images.map((i) => i.credit)),
  );
  const credits = photoCredits.filter((c) => usedCredits.has(c.id));
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-4 py-8 focus-visible:outline-none sm:px-6 print:max-w-none print:gap-6 print:py-0"
    >
      <header>
        <h1 translate="no" className="font-heading text-5xl leading-none">
          {brand}
        </h1>
        <p className="mt-4 text-lg leading-relaxed">{profile.positioning}</p>
      </header>

      <section aria-labelledby="p-about" className="break-inside-avoid">
        <h2 id="p-about" className="font-heading text-2xl">
          About
        </h2>
        <div className="mt-3 flex flex-col gap-2 text-sm leading-relaxed">
          {profile.bio.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </section>

      <section aria-labelledby="p-career" className="break-inside-avoid">
        <h2 id="p-career" className="font-heading text-2xl">
          Career
        </h2>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {profile.timeline.map((t) => (
            <li key={`${t.year}-${t.title}`}>
              <span className="text-muted">{t.year}</span> {t.title}. {t.detail}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="p-certs" className="break-inside-avoid">
        <h2 id="p-certs" className="font-heading text-2xl">
          Certifications
        </h2>
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {profile.certifications.map((c) => (
            <li key={c.id}>
              {c.name}, {c.issuer}, {c.year}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="p-work">
        <h2 id="p-work" className="font-heading text-2xl">
          Selected work
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-6 print:grid-cols-3">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} print />
          ))}
        </div>
      </section>

      <section aria-labelledby="p-refs" className="break-inside-avoid">
        <h2 id="p-refs" className="font-heading text-2xl">
          References
        </h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {references.map((r) => (
            <li key={r.id}>
              {r.name}, {r.role}. {r.relation}. Contact details on request.
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="p-credits" className="break-inside-avoid">
        <h2 id="p-credits" className="font-heading text-2xl">
          Photo credits
        </h2>
        <ul className="mt-3 flex flex-col gap-1 text-xs leading-relaxed">
          {credits.map((c) => (
            <li key={c.id} className="[overflow-wrap:anywhere]">
              {c.title} by {c.author}, <a href={c.licenceUrl}>{c.licence}</a>.{" "}
              {c.sourceUrl}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
