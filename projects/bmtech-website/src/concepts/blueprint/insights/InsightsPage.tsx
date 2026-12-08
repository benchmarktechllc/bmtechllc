import { articles, tags } from "../../../content/articles";
import { InsightsExplorer } from "./InsightsExplorer";

export function InsightsPage() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Insights</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        Insights
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        Short, practical notes on adopting AI agents. Search by word or filter by tag.
      </p>
      <InsightsExplorer articles={articles} tags={tags} />
    </div>
  );
}
