/** Local adapter: the shared DataNote copy is not verbatim from security.ts, so C renders its own from the security wording. */
export function DataNote({ className }: { className?: string }) {
  return (
    <p className={`bmt-data${className ? " " + className : ""}`} data-testid="data-note">
      Your data stays out of model training. We use business API plans that keep your content out of model training. Access sits in accounts you control.
    </p>
  );
}
