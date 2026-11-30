import Image from "next/image";
import type { Project } from "@/lib/types";

export function ProjectCard({
  project,
  print = false,
  eager = false,
}: {
  project: Project;
  /** Print layout: heading and summary always visible, images eager. */
  print?: boolean;
  /** Preload the first visible portfolio images for the home page. */
  eager?: boolean;
}) {
  const image = project.images[0];
  const meta = (
    <span className="text-muted block text-sm">
      {project.category}, {project.year}
    </span>
  );
  return (
    <article className="break-inside-avoid">
      {image ? (
        <Image
          src={image.src}
          alt={image.alt}
          width={1200}
          height={800}
          loading={print || eager ? "eager" : "lazy"}
          sizes="(min-width: 1024px) 352px, (min-width: 640px) 50vw, 100vw"
          className="rounded-theme h-auto w-full"
        />
      ) : null}
      {print ? (
        <div className="mt-3">
          <h3 className="font-heading text-xl">{project.title}</h3>
          {meta}
          <p className="mt-2 text-sm">{project.summary}</p>
        </div>
      ) : (
        <details className="mt-3">
          <summary className="cursor-pointer">
            <h3 className="font-heading inline text-xl">{project.title}</h3>
            {meta}
          </summary>
          <p className="mt-2 text-sm leading-relaxed">{project.summary}</p>
        </details>
      )}
    </article>
  );
}
