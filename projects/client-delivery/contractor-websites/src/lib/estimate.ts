// Deterministic renovation estimator (docs/superpowers/plans/2026-11-30-slice-3-marrow.md).
import type {
  EstimateInput,
  EstimateLineItem,
  EstimateRates,
  EstimateResult,
} from "./types";

export const ESTIMATE_SPREAD = 0.12;

type Parsed =
  | { ok: true; input: EstimateInput }
  | { ok: false; status: 400; error: string };

const fail = (error: string): Parsed => ({ ok: false, status: 400, error });

export function optionsFor(room: string, rates: EstimateRates) {
  return rates.options.filter((o) => o.appliesTo.includes(room));
}

export function parseEstimateInput(raw: unknown, rates: EstimateRates): Parsed {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return fail("Send a JSON object with roomType, sqft, tier and options.");
  }
  const o = raw as Record<string, unknown>;
  const room = rates.roomTypes.find((r) => r.id === o.roomType);
  if (!room) return fail("Unknown room type.");
  const tier = rates.tiers.find((t) => t.id === o.tier);
  if (!tier) return fail("Unknown finish tier.");
  const { min, max } = rates.sqft;
  if (
    typeof o.sqft !== "number" ||
    !Number.isInteger(o.sqft) ||
    o.sqft < min ||
    o.sqft > max
  ) {
    return fail(`sqft must be a whole number from ${min} to ${max}.`);
  }
  if (!Array.isArray(o.options)) return fail("options must be an array.");
  const allowed = new Set(optionsFor(room.id, rates).map((x) => x.id));
  const seen = new Set<string>();
  for (const id of o.options) {
    if (typeof id !== "string" || !allowed.has(id)) {
      return fail(
        "Unknown option, or an option that does not apply to this room.",
      );
    }
    if (seen.has(id)) return fail("Options must not repeat.");
    seen.add(id);
  }
  return {
    ok: true,
    input: {
      roomType: room.id,
      sqft: o.sqft,
      tier: tier.id,
      options: [...(o.options as string[])],
    },
  };
}

const roundTo100 = (n: number) => Math.round(n / 100) * 100;

export function calculateEstimate(
  input: EstimateInput,
  rates: EstimateRates,
): EstimateResult {
  const room = rates.roomTypes.find((r) => r.id === input.roomType);
  const tier = rates.tiers.find((t) => t.id === input.tier);
  if (!room || !tier) throw new Error("Unknown room type or tier");
  const lineItems: EstimateLineItem[] = [
    {
      id: "base",
      label: `${room.label}, ${input.sqft} sq ft, ${tier.label} finish`,
      amount: Math.round(room.basePerSqft * input.sqft * tier.multiplier),
    },
  ];
  for (const o of rates.options) {
    if (input.options.includes(o.id)) {
      lineItems.push({ id: o.id, label: o.label, amount: o.flat });
    }
  }
  const subtotal = lineItems.reduce((n, l) => n + l.amount, 0);
  return {
    input: { ...input, options: [...input.options] },
    lineItems,
    subtotal,
    low: roundTo100(subtotal * (1 - ESTIMATE_SPREAD)),
    high: roundTo100(subtotal * (1 + ESTIMATE_SPREAD)),
    currency: "USD",
  };
}

export function pruneOptions(
  input: EstimateInput,
  rates: EstimateRates,
): EstimateInput {
  const allowed = new Set(optionsFor(input.roomType, rates).map((o) => o.id));
  return { ...input, options: input.options.filter((id) => allowed.has(id)) };
}

export function toEstimateQuery(input: EstimateInput): string {
  const parts = [
    `room=${encodeURIComponent(input.roomType)}`,
    `sqft=${input.sqft}`,
    `tier=${encodeURIComponent(input.tier)}`,
  ];
  if (input.options.length > 0) {
    parts.push(`options=${input.options.map(encodeURIComponent).join(",")}`);
  }
  return parts.join("&");
}

export function parseEstimateQuery(
  params: URLSearchParams,
  rates: EstimateRates,
): EstimateInput | null {
  const room = params.get("room");
  const sqft = params.get("sqft");
  const tier = params.get("tier");
  if (room === null || sqft === null || tier === null) return null;
  if (!/^[1-9]\d*$/.test(sqft)) return null;
  const optionsRaw = params.get("options") ?? "";
  const parsed = parseEstimateInput(
    {
      roomType: room,
      sqft: Number(sqft),
      tier,
      options: optionsRaw === "" ? [] : optionsRaw.split(","),
    },
    rates,
  );
  if (!parsed.ok) return null;
  const chosen = new Set(parsed.input.options);
  return {
    ...parsed.input,
    options: rates.options.filter((o) => chosen.has(o.id)).map((o) => o.id),
  };
}

export function formatUSD(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function formatRange(low: number, high: number): string {
  return `${formatUSD(low)} – ${formatUSD(high)}`;
}
