import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { caseStudySlugs, getCaseStudy, projects } from "@/data/halvorsen";
import { getShowcaseCard } from "@/data/showcase";
import { CaseStudyGallery } from "../../_components/CaseStudyGallery";

export function generateStaticParams() {
  return caseStudySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/halvorsen/case-studies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) return {};
  return { title: `${study.title}, ${getShowcaseCard("halvorsen").brand}` };
}

export default async function Page({
  params,
}: PageProps<"/halvorsen/case-studies/[slug]">) {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) notFound();
  const project = projects.find((p) => p.id === study.projectId);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-14 px-4 py-10 focus-visible:outline-none sm:px-6 lg:px-8"
    >
      <header>
        <Link
          href="/halvorsen/projects"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          All projects
        </Link>
        <h1 className="font-heading mt-4 max-w-4xl text-4xl leading-tight font-extrabold tracking-tight text-balance sm:text-6xl">
          {study.title}
        </h1>
        <p className="mt-4 max-w-3xl text-xl leading-relaxed">{study.deck}</p>
        <p className="text-muted mt-3">
          Client: {study.client}
          {project
            ? `. ${project.sector}, ${project.borough}, ${project.year}.`
            : ""}
        </p>
      </header>

      <section aria-labelledby="outcomes-heading">
        <h2 id="outcomes-heading" className="font-heading text-3xl font-bold">
          Outcomes
        </h2>
        <dl
          aria-label="Outcome metrics"
          className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {study.metrics.map((m) => (
            <div
              key={m.label}
              className="border-accent flex flex-col-reverse justify-end gap-1 border-t-4 pt-4"
            >
              <dt className="text-muted">{m.label}</dt>
              <dd>
                <span className="font-heading block text-4xl font-extrabold">
                  {m.value}
                </span>
                {m.detail ? (
                  <span className="text-muted block text-sm">{m.detail}</span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="challenge-heading">
          <h2
            id="challenge-heading"
            className="font-heading text-3xl font-bold"
          >
            The challenge
          </h2>
          <div className="mt-4 flex max-w-prose flex-col gap-4 leading-relaxed">
            {study.challenge.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
        <section aria-labelledby="approach-heading">
          <h2 id="approach-heading" className="font-heading text-3xl font-bold">
            Our approach
          </h2>
          <div className="mt-4 flex max-w-prose flex-col gap-4 leading-relaxed">
            {study.approach.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      </div>

      <section aria-labelledby="gallery-heading">
        <h2 id="gallery-heading" className="font-heading text-3xl font-bold">
          Gallery
        </h2>
        <div className="mt-6">
          <CaseStudyGallery images={study.gallery} />
        </div>
      </section>

      <section
        aria-labelledby="case-cta-heading"
        className="border-border bg-surface flex flex-wrap items-center justify-between gap-6 border p-6 sm:p-10"
      >
        <h2
          id="case-cta-heading"
          className="font-heading max-w-xl text-2xl font-bold"
        >
          Have a project like this one?
        </h2>
        <Link
          href="/halvorsen/rfp"
          className="bg-accent text-accent-fg inline-flex min-h-11 items-center px-6 py-2 font-medium"
        >
          Request a proposal
        </Link>
      </section>
    </main>
  );
}
