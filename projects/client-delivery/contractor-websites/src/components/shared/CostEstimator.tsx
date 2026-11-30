"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useEstimate } from "@/hooks/useEstimate";
import {
  formatUSD,
  optionsFor,
  pruneOptions,
  toEstimateQuery,
} from "@/lib/estimate";
import type {
  EstimateInput,
  EstimateRates,
  EstimateResponse,
} from "@/lib/types";
import { EstimateBreakdown } from "./EstimateBreakdown";
import { Choice, ChoiceGroup, Field, Select, TextInput } from "./Field";

const DEBOUNCE_MS = 300;

const EstimateContext = createContext<EstimateResponse | null>(null);

/** Links to `href` with the estimate on screen in the query string. Renders only while a result is ready. */
export function EstimateHandoffLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const result = useContext(EstimateContext);
  if (!result) return null;
  return (
    <Link
      href={`${href}?${toEstimateQuery(result.input)}`}
      className="bg-accent text-accent-fg rounded-theme inline-flex min-h-11 items-center px-6 py-2 font-medium"
    >
      {children}
    </Link>
  );
}

/** A whole number of square feet within the rates' bounds, or null. */
function parseSqft(text: string, rates: EstimateRates): number | null {
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= rates.sqft.min && n <= rates.sqft.max ? n : null;
}

export function CostEstimator({
  rates,
  children,
}: {
  rates: EstimateRates;
  /** Rendered under the result; use `EstimateHandoffLink` here. */
  children?: ReactNode;
}) {
  const [roomType, setRoomType] = useState(rates.roomTypes[0].id);
  const [tier, setTier] = useState(rates.tiers[0].id);
  const [options, setOptions] = useState<string[]>([]);
  const [sqftText, setSqftText] = useState(String(rates.sqft.default));
  // The size that requests use: it trails the text by DEBOUNCE_MS.
  const [appliedText, setAppliedText] = useState(sqftText);

  useEffect(() => {
    if (appliedText === sqftText) return;
    const timer = setTimeout(() => setAppliedText(sqftText), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [sqftText, appliedText]);

  const typedSqft = parseSqft(sqftText, rates);
  const appliedSqft = parseSqft(appliedText, rates);
  const sizeError =
    typedSqft === null
      ? `Enter a whole number from ${rates.sqft.min.toLocaleString("en-US")} to ${rates.sqft.max.toLocaleString("en-US")}`
      : undefined;

  const input: EstimateInput | null =
    typedSqft === null || appliedSqft === null
      ? null
      : { roomType, sqft: appliedSqft, tier, options };
  const state = useEstimate(input);

  const roomOptions = optionsFor(roomType, rates);
  // A valid size whose request has not started yet reads as loading, not idle.
  const kind =
    state.kind === "idle" && typedSqft !== null ? "loading" : state.kind;

  function changeRoom(next: string) {
    setRoomType(next);
    setOptions(
      (current) =>
        pruneOptions({ roomType: next, sqft: 0, tier, options: current }, rates)
          .options,
    );
  }

  function toggleOption(id: string, on: boolean) {
    setOptions((current) => {
      const chosen = new Set(current);
      if (on) chosen.add(id);
      else chosen.delete(id);
      // Keep the order of the rates so requests and links are stable.
      return rates.options.filter((o) => chosen.has(o.id)).map((o) => o.id);
    });
  }

  const ready = state.kind === "ready" ? state.result : null;

  return (
    <section
      aria-label="Renovation cost estimator"
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-6">
        <Field id="estimate-room" label="Room type">
          <Select value={roomType} onChange={(e) => changeRoom(e.target.value)}>
            {rates.roomTypes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="estimate-sqft" label="Size (sq ft)" error={sizeError}>
          <TextInput
            inputMode="numeric"
            autoComplete="off"
            value={sqftText}
            onChange={(e) => setSqftText(e.target.value.trim())}
          />
        </Field>
        <ChoiceGroup id="estimate-tier" legend="Finish tier">
          {rates.tiers.map((t) => (
            <Choice
              key={t.id}
              type="radio"
              name="estimate-tier"
              value={t.id}
              label={t.label}
              checked={tier === t.id}
              onChange={() => setTier(t.id)}
            />
          ))}
        </ChoiceGroup>
        <ChoiceGroup id="estimate-options" legend="Options">
          {roomOptions.map((o) => (
            <Choice
              key={o.id}
              value={o.id}
              label={`${o.label} (${formatUSD(o.flat)})`}
              checked={options.includes(o.id)}
              onChange={(on) => toggleOption(o.id, on)}
            />
          ))}
        </ChoiceGroup>
      </div>
      <div className="flex flex-col gap-6">
        <section
          aria-label="Estimate"
          aria-busy={kind === "loading"}
          className="border-border bg-surface flex flex-col gap-4 border p-5 sm:p-6"
        >
          {kind === "error" ? (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p className="text-danger font-medium">
                Couldn&apos;t update the estimate
              </p>
              <button
                type="button"
                onClick={state.retry}
                className="border-accent text-accent hover:bg-bg rounded-theme min-h-11 border px-5 py-2 font-medium"
              >
                Retry
              </button>
            </div>
          ) : typedSqft === null ? (
            <p className="text-muted">
              Enter a size in square feet to see a range.
            </p>
          ) : state.result ? (
            <EstimateBreakdown result={state.result} />
          ) : (
            <p className="text-muted">Working out the range…</p>
          )}
        </section>
        <EstimateContext.Provider value={ready}>
          {children}
        </EstimateContext.Provider>
      </div>
    </section>
  );
}
