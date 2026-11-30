import type { Metadata } from "next";
import { ProjectsExplorer } from "../_components/ProjectsExplorer";

export const metadata: Metadata = {
  title: "Projects, Halvorsen Pierce Construction",
};

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 focus-visible:outline-none sm:px-6 lg:px-8"
    >
      <h1 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Projects
      </h1>
      <p className="text-muted mt-3 max-w-prose">
        Recent healthcare, office, research and education projects. Filter the
        list and the map follows; select a pin to find its card.
      </p>
      <ProjectsExplorer />
    </main>
  );
}
