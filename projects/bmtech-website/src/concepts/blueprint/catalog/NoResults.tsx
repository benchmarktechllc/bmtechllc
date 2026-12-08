export function NoResults({
  functionName,
  industryName,
  onReset,
}: {
  functionName: string | null;
  industryName: string | null;
  onReset: () => void;
}) {
  const parts = [functionName, industryName].filter((p): p is string => p !== null);
  return (
    <div className="mt-6 rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
      <p className="font-bp-serif text-xl font-semibold">No agents match {parts.join(" and ")}</p>
      <p className="mt-2 text-bp-ink-muted">Try a different combination, or clear the filters.</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
      >
        Clear filters and show all agents
      </button>
    </div>
  );
}
