import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Project } from "@/lib/types";

export function ProjectCard({
  project,
  caseStudyHref,
  stacked = false,
  children,
}: {
  project: Project;
  caseStudyHref?: string;
  /** Image above text (home); default puts the image beside the text on wider screens. */
  stacked?: boolean;
  children?: ReactNode;
}) {
  const image = project.images[0];
  return (
    <article
      className={`border-border bg-surface grid h-full border ${
        stacked ? "" : "sm:grid-cols-[13rem_1fr]"
      }`}
    >
      {image ? (
        <Image
          src={image.src}
          alt={image.alt}
          width={1200}
          height={800}
          sizes={
            stacked
              ? "(min-width: 1024px) 400px, 100vw"
              : "(min-width: 640px) 208px, 100vw"
          }
          className="h-full w-full object-cover"
        />
      ) : null}
      <div className="flex flex-col gap-2 p-4">
        <h3 className="font-heading text-xl leading-tight font-bold">
          {project.title}
        </h3>
        <p className="text-muted text-sm">
          {project.sector}, {project.borough}, {project.year}
        </p>
        <p className="text-sm">
          {project.valueBand}
          {project.sqft
            ? `, ${project.sqft.toLocaleString("en-US")} sq ft`
            : ""}
        </p>
        <p className="text-muted text-sm leading-relaxed">{project.summary}</p>
        <div className="mt-auto flex flex-wrap gap-x-5 pt-2">
          {caseStudyHref ? (
            <Link
              href={caseStudyHref}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Read case study
              <span className="sr-only"> for {project.title}</span>
            </Link>
          ) : null}
          {children}
        </div>
      </div>
    </article>
  );
}
