"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EstimateBreakdown } from "@/components/shared/EstimateBreakdown";
import { estimateRates } from "@/data/marrow";
import { calculateEstimate, parseEstimateQuery } from "@/lib/estimate";
import type { EstimateResult } from "@/lib/types";

export type AttachedEstimateState =
  | { kind: "none" }
  | { kind: "invalid" }
  | { kind: "ready"; result: EstimateResult };

const QUERY_KEYS = ["room", "sqft", "tier", "options"];

/**
 * Reads the estimate handed over from the estimator. The link carries inputs only;
 * the figures are worked out here from the seed rates, so an edited link can at
 * worst be reported as incomplete.
 */
export function useAttachedEstimate(): AttachedEstimateState {
  const params = useSearchParams();
  if (!QUERY_KEYS.some((k) => params.has(k))) return { kind: "none" };
  const input = parseEstimateQuery(params, estimateRates);
  if (!input) return { kind: "invalid" };
  return { kind: "ready", result: calculateEstimate(input, estimateRates) };
}

export function EstimateRegion({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-labelledby="attached-estimate-heading"
      className="border-border bg-surface border p-5 sm:p-6"
    >
      <h2
        id="attached-estimate-heading"
        className="font-heading text-xl font-semibold"
      >
        Your estimate
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function AttachedEstimate() {
  const state = useAttachedEstimate();
  return (
    <EstimateRegion>
      {state.kind === "ready" ? (
        <EstimateBreakdown result={state.result} />
      ) : state.kind === "invalid" ? (
        <p>
          This estimate link is incomplete.{" "}
          <Link
            href="/marrow/estimate"
            className="text-accent underline underline-offset-4"
          >
            Get an estimate
          </Link>
        </p>
      ) : (
        <p>
          No estimate attached.{" "}
          <Link
            href="/marrow/estimate"
            className="text-accent underline underline-offset-4"
          >
            Get an estimate
          </Link>
        </p>
      )}
    </EstimateRegion>
  );
}
