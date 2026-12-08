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
    <div className="mt-6 rounded-cr border border-cr-line bg-cr-surface p-5">
      <p className="font-cr-mono text-lg font-semibold">No agents match {parts.join(" and ")}</p>
      <p className="mt-2 text-cr-ink-muted">Try a different combination, or clear the filters.</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 font-semibold text-cr-accent-ink"
      >
        Clear filters and show all agents
      </button>
    </div>
  );
}
