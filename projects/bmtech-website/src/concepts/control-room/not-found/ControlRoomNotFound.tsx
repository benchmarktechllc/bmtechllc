import Link from "next/link";

export function ControlRoomNotFound() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ error 404</p>
      <h1 className="mt-3 text-3xl font-semibold">Signal lost: page not found</h1>
      <p className="mt-4 max-w-prose text-cr-ink-muted">
        This console page does not exist yet, or the address is wrong.
      </p>
      <p className="mt-6">
        <Link
          href="/control-room"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 font-semibold text-cr-accent-ink"
        >
          Back to the Control Room
        </Link>
      </p>
    </div>
  );
}
