/** Every OpenStreetMap tile request. Tests never reach the real tile servers. */
export const TILE_GLOB = "https://tile.openstreetmap.org/**";

/** 1x1 transparent PNG, base64. */
export const TRANSPARENT_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/**
 * Console errors Chromium emits when tile requests are aborted. Our own code must never
 * call console.error, so the only tolerated message is the browser's resource failure
 * for a tile URL (the guard records `console.error: <text> @ <resource url>`).
 */
export const TILE_FAILURE_CONSOLE =
  /^console\.error: Failed to load resource.* @ https:\/\/tile\.openstreetmap\.org\//;
