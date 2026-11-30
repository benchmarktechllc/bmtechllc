import { availability as vance } from "./vance";
import type { Availability, SiteId } from "@/lib/types";

const REGISTRY: Partial<Record<SiteId, Availability>> = { vance };

export function getAvailability(site: SiteId): Availability | undefined {
  return REGISTRY[site];
}
