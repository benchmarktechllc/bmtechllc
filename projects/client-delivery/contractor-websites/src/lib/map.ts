// Map constants and tile-health logic for the Halvorsen project map. Pure; no Leaflet import.

export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export type LatLngTuple = [number, number];

export const NYC_BOUNDS: [LatLngTuple, LatLngTuple] = [
  [40.49, -74.27],
  [40.92, -73.68],
];
export const NYC_CENTER: LatLngTuple = [40.7, -73.97];

export const TILE_WATCHDOG_MS = 8000;

export function isInNyc(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const [[south, west], [north, east]] = NYC_BOUNDS;
  return lat >= south && lat <= north && lng >= west && lng <= east;
}

export type TileStatus = "loading" | "ready" | "failed";

export function tileStatus(s: {
  loads: number;
  errors: number;
  elapsedMs: number;
}): TileStatus {
  if (s.loads >= 1) return "ready";
  if (s.errors >= 2 || s.elapsedMs >= TILE_WATCHDOG_MS) return "failed";
  return "loading";
}
