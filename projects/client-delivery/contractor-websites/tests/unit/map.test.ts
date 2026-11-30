import { describe, expect, it } from "vitest";
import {
  NYC_BOUNDS,
  NYC_CENTER,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  TILE_WATCHDOG_MS,
  isInNyc,
  tileStatus,
} from "@/lib/map";

describe("map constants", () => {
  it("uses the OpenStreetMap tile URL template", () => {
    expect(OSM_TILE_URL).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
  });

  it("credits OpenStreetMap contributors with a link", () => {
    expect(OSM_ATTRIBUTION).toBe(
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    );
  });

  it("bounds NYC and centers inside them", () => {
    expect(NYC_BOUNDS).toEqual([
      [40.49, -74.27],
      [40.92, -73.68],
    ]);
    const [lat, lng] = NYC_CENTER;
    expect(isInNyc(lat, lng)).toBe(true);
  });

  it("has an 8 second tile watchdog", () => {
    expect(TILE_WATCHDOG_MS).toBe(8000);
  });
});

describe("isInNyc", () => {
  it("accepts neighborhood coordinates in each borough", () => {
    expect(isInNyc(40.65, -73.95)).toBe(true); // Brooklyn
    expect(isInNyc(40.75, -73.98)).toBe(true); // Manhattan
    expect(isInNyc(40.58, -74.15)).toBe(true); // Staten Island
  });

  it("accepts the bounds themselves", () => {
    expect(isInNyc(40.49, -74.27)).toBe(true);
    expect(isInNyc(40.92, -73.68)).toBe(true);
  });

  it("rejects points outside the box", () => {
    expect(isInNyc(40.2, -74.0)).toBe(false); // south
    expect(isInNyc(41.2, -74.0)).toBe(false); // north
    expect(isInNyc(40.7, -74.5)).toBe(false); // west
    expect(isInNyc(40.7, -73.5)).toBe(false); // east
  });

  it("rejects non-finite values", () => {
    expect(isInNyc(Number.NaN, -74)).toBe(false);
    expect(isInNyc(40.7, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("tileStatus", () => {
  it("is loading at the start", () => {
    expect(tileStatus({ loads: 0, errors: 0, elapsedMs: 0 })).toBe("loading");
  });

  it("is ready once one tile loaded, even with many errors", () => {
    expect(tileStatus({ loads: 1, errors: 5, elapsedMs: 0 })).toBe("ready");
    expect(tileStatus({ loads: 2, errors: 0, elapsedMs: 20000 })).toBe("ready");
  });

  it("fails after two errors with no loads", () => {
    expect(tileStatus({ loads: 0, errors: 2, elapsedMs: 0 })).toBe("failed");
    expect(tileStatus({ loads: 0, errors: 3, elapsedMs: 100 })).toBe("failed");
  });

  it("keeps loading after a single error", () => {
    expect(tileStatus({ loads: 0, errors: 1, elapsedMs: 0 })).toBe("loading");
  });

  it("fails when the watchdog elapses with no loads", () => {
    expect(tileStatus({ loads: 0, errors: 0, elapsedMs: 8000 })).toBe("failed");
    expect(tileStatus({ loads: 0, errors: 0, elapsedMs: 7999 })).toBe(
      "loading",
    );
  });
});
