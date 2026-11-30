import { describe, expect, it } from "vitest";
import {
  bookingsKey,
  hideBooked,
  parseBookedIds,
  withBooked,
} from "@/lib/booking-storage";
import type { Slot } from "@/lib/types";

const slot = (id: string): Slot => ({
  id,
  date: id.slice(0, 10),
  start: id.slice(11),
  end: "12:00",
});

describe("bookingsKey", () => {
  it("scopes the key to the site", () => {
    expect(bookingsKey("vance")).toBe("demo:vance:bookings");
  });
});

describe("parseBookedIds", () => {
  it("returns [] for null and corrupt values", () => {
    expect(parseBookedIds(null)).toEqual([]);
    expect(parseBookedIds("x")).toEqual([]);
    expect(parseBookedIds("{}")).toEqual([]);
    expect(parseBookedIds("[1]")).toEqual([]);
  });

  it("parses an array of ids", () => {
    expect(parseBookedIds('["2026-12-10T10:00"]')).toEqual([
      "2026-12-10T10:00",
    ]);
  });
});

describe("withBooked", () => {
  it("appends a new id", () => {
    expect(withBooked(["a"], "b")).toEqual(["a", "b"]);
  });

  it("does not duplicate an existing id", () => {
    expect(withBooked(["a", "b"], "a")).toEqual(["a", "b"]);
  });
});

describe("hideBooked", () => {
  it("removes only matching slots", () => {
    const slots = [
      slot("2026-12-10T09:00"),
      slot("2026-12-10T10:00"),
      slot("2026-12-10T11:00"),
    ];
    expect(
      hideBooked(slots, ["2026-12-10T10:00", "2030-01-01T09:00"]).map(
        (s) => s.id,
      ),
    ).toEqual(["2026-12-10T09:00", "2026-12-10T11:00"]);
  });

  it("returns all slots when nothing is booked", () => {
    expect(hideBooked([slot("2026-12-10T09:00")], [])).toHaveLength(1);
  });
});
