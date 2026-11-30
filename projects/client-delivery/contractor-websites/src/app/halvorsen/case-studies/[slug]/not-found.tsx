import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 focus-visible:outline-none sm:px-6"
    >
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">
        Case study not found
      </h1>
      <p className="text-muted mt-4">
        We have two case studies, and this address matches neither of them.
      </p>
      <Link
        href="/halvorsen/projects"
        className="bg-accent text-accent-fg mt-8 inline-flex min-h-11 items-center px-6 py-2 font-medium"
      >
        Browse all projects
      </Link>
    </main>
  );
}
