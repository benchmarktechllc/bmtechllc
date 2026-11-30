import type { EstimateResult } from "@/lib/types";
import { formatRange, formatUSD } from "@/lib/estimate";
import { SimulatedBadge } from "./SimulatedBadge";

/**
 * A renovation estimate: the range, the line items behind it and the labels that
 * say it is simulated and illustrative. The range sits in a polite live region so
 * a changed estimate is announced.
 */
export function EstimateBreakdown({
  result,
  heading,
}: {
  result: EstimateResult;
  heading?: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <SimulatedBadge />
        <p className="text-muted text-sm">
          Estimate is illustrative: a starting range, not a quote.
        </p>
      </div>
      {heading ? (
        <h3 className="font-heading text-xl font-semibold">{heading}</h3>
      ) : null}
      <p
        aria-live="polite"
        className="font-heading text-accent text-3xl font-bold break-words sm:text-4xl"
      >
        {formatRange(result.low, result.high)}
      </p>
      <ul aria-label="Line items" className="flex flex-col">
        {result.lineItems.map((item) => (
          <li
            key={item.id}
            className="border-border flex items-baseline justify-between gap-4 border-t py-2"
          >
            <span>{item.label}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {formatUSD(item.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
