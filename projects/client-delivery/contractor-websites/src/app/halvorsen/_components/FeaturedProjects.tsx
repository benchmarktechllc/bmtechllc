import Link from "next/link";
import { caseStudyForProject, home, projects } from "@/data/halvorsen";
import { ProjectCard } from "./ProjectCard";

export function FeaturedProjects() {
  const featured = home.featuredProjectIds
    .map((id) => projects.find((p) => p.id === id))
    .filter((p) => p !== undefined);
  return (
    <section aria-labelledby="featured-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="featured-heading" className="font-heading text-3xl font-bold">
          Featured projects
        </h2>
        <Link
          href="/halvorsen/projects"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          All projects on the map
        </Link>
      </div>
      <ul className="mt-6 grid gap-6 lg:grid-cols-3">
        {featured.map((p) => {
          const study = caseStudyForProject(p.id);
          return (
            <li key={p.id}>
              <ProjectCard
                project={p}
                stacked
                caseStudyHref={
                  study ? `/halvorsen/case-studies/${study.slug}` : undefined
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
