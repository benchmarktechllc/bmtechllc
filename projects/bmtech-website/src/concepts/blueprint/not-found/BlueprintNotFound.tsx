import Link from "next/link";

export function BlueprintNotFound() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / 404</p>
      <h1 className="mt-3 font-bp-serif text-4xl font-semibold">Page not found</h1>
      <p className="mt-4 max-w-prose text-bp-ink-muted">
        This section of the document does not exist yet, or the address is wrong.
      </p>
      <p className="mt-6">
        <Link
          href="/blueprint"
          className="inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
        >
          Back to the Blueprint home
        </Link>
      </p>
    </div>
  );
}
