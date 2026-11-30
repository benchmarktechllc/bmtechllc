export function SkipLink({ href = "#main" }: { href?: string }) {
  return (
    <a
      href={href}
      className="bg-accent text-accent-fg rounded-theme sr-only px-4 py-2 text-sm focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
    >
      Skip to content
    </a>
  );
}
