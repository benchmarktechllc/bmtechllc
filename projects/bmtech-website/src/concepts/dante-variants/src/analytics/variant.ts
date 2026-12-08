// Variant assignment (04-ab-testing.md §1). Runs once before first render.
//   ?v=reset clears bmt_variant and bmt_vid.
//   Priority: path variant (/a/, /b/, /c/) > ?v=a|b|c > localStorage.bmt_variant > fnv1a(bmt_vid) % 100 with weights 34/33/33.
// variant_assigned fires once per browser (when bmt_variant is first written), or once per page load in privacy mode.
import { variantFromPath, VARIANTS, type Variant } from "../variant-path";
import { privacyMode, safeGet, safeRemove, safeSet, uuid } from "./env";
import { track } from "./track";

export const VARIANT_KEY = "bmt_variant";
export const VID_KEY = "bmt_vid";
export type AssignMethod = "url" | "sticky" | "hash";

export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function parseWeights(raw: string | undefined): [number, number, number] {
  const parts = (raw ?? "").split(",").map((s) => Number(s.trim()));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n) && n >= 0) && parts.reduce((a, b) => a + b, 0) === 100) {
    return parts as [number, number, number];
  }
  return [34, 33, 33];
}

export function variantForBucket(bucket: number, weights: [number, number, number] = [34, 33, 33]): Variant {
  if (bucket < weights[0]) return "a";
  if (bucket < weights[0] + weights[1]) return "b";
  return "c";
}

export function variantForVid(vid: string, weights?: [number, number, number]): Variant {
  return variantForBucket(fnv1a(vid) % 100, weights);
}

const isVariant = (v: string | null | undefined): v is Variant => v === "a" || v === "b" || v === "c";

let resolved: Variant | null = null;
let memoryVid: string | null = null;

/** Test hook. */
export function __resetVariantForTests(): void {
  resolved = null;
  memoryVid = null;
}

/** The variant for this page load (after resolveVariant), else from the URL path, else "a". */
export function getVariant(): Variant {
  if (resolved) return resolved;
  if (typeof window !== "undefined") {
    const fromPath = variantFromPath(window.location.pathname);
    if (fromPath) return fromPath;
    const d = document.documentElement.dataset.variant;
    if (isVariant(d)) return d;
  }
  return "a";
}

export function resolveVariant(fromPath: Variant | null): Variant {
  if (resolved) return resolved;
  const privacy = privacyMode();
  const params = new URLSearchParams(window.location.search);
  const q = params.get("v");

  if (q === "reset") {
    safeRemove("local", VARIANT_KEY);
    safeRemove("local", VID_KEY);
  }

  const stored = privacy ? null : safeGet("local", VARIANT_KEY);
  const sticky = isVariant(stored) ? stored : null;

  let variant: Variant;
  let method: AssignMethod;
  if (fromPath) {
    variant = fromPath; method = sticky === fromPath ? "sticky" : "url";
  } else if (isVariant(q)) {
    variant = q; method = "url";
  } else if (sticky) {
    variant = sticky; method = "sticky";
  } else {
    let vid = privacy ? memoryVid : safeGet("local", VID_KEY);
    if (!vid) {
      vid = uuid();
      if (privacy) memoryVid = vid;
      else safeSet("local", VID_KEY, vid);
    }
    variant = variantForVid(vid, parseWeights(import.meta.env.VITE_VARIANT_WEIGHTS));
    method = "hash";
  }

  resolved = variant;
  const isNewAssignment = privacy || !isVariant(stored);
  if (!privacy) safeSet("local", VARIANT_KEY, variant);
  if (isNewAssignment) track("variant_assigned", { variant, method }, variant);
  return variant;
}

export { VARIANTS };
