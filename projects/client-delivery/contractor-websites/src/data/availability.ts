import { availability as vance } from "./vance";
import { availability as marrow } from "./marrow";
import type { Availability, SiteId } from "@/lib/types";

const REGISTRY: Partial<Record<SiteId, Availability>> = { vance, marrow };

export function getAvailability(site: SiteId): Availability | undefined {
  return REGISTRY[site];
}
