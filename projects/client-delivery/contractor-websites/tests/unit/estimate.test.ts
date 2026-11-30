import { describe, expect, it } from "vitest";

// Modules are imported lazily so a missing module fails only its own tests.
const loadLib = () => import("@/lib/estimate");
const loadRates = async () => (await import("@/data/marrow")).estimateRates;

type Input = {
  roomType: string;
  sqft: number;
  tier: string;
  options: string[];
};

const PRIMARY_120: Input = {
  roomType: "primary-bath",
  sqft: 120,
  tier: "premium",
  options: [],
};

const withInput = (patch: Partial<Input>): Input => ({
  ...PRIMARY_120,
  ...patch,
});

describe("estimate constants", () => {
  it("ESTIMATE_SPREAD is 0.12", async () => {
    expect((await loadLib()).ESTIMATE_SPREAD).toBe(0.12);
  });
});

describe("calculateEstimate pinned values", () => {
  it("primary bath, 120 sq ft, premium, no options: base 89100, range 78400 to 99800", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(PRIMARY_120, await loadRates());
    expect(r.subtotal).toBe(89100);
    expect(r.low).toBe(78400);
    expect(r.high).toBe(99800);
    expect(r.currency).toBe("USD");
    expect(r.lineItems).toHaveLength(1);
    expect(r.lineItems[0]).toEqual(
      expect.objectContaining({
        id: "base",
        label: "Primary bath, 120 sq ft, Premium finish",
        amount: 89100,
      }),
    );
  });

  it("adding heated floors gives 92300 and a 81200 to 103400 range", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(
      withInput({ options: ["heated-floors"] }),
      await loadRates(),
    );
    expect(r.subtotal).toBe(92300);
    expect(r.low).toBe(81200);
    expect(r.high).toBe(103400);
    expect(r.lineItems).toHaveLength(2);
    expect(r.lineItems[1]).toEqual(
      expect.objectContaining({ label: "Heated floors", amount: 3200 }),
    );
  });

  it("the default input (kitchen, 180 sq ft, essential) is 81000 with range 71300 to 90700", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(
      { roomType: "kitchen", sqft: 180, tier: "essential", options: [] },
      await loadRates(),
    );
    expect(r.subtotal).toBe(81000);
    expect(r.low).toBe(71300);
    expect(r.high).toBe(90700);
  });

  it("tier bases for a 120 sq ft primary bath are 66000, 89100 and 118800", async () => {
    const { calculateEstimate } = await loadLib();
    const rates = await loadRates();
    const bases = ["essential", "premium", "bespoke"].map(
      (tier) =>
        calculateEstimate(withInput({ tier }), rates).lineItems[0].amount,
    );
    expect(bases).toEqual([66000, 89100, 118800]);
  });

  it("base labels use the room and tier labels", async () => {
    const { calculateEstimate } = await loadLib();
    const rates = await loadRates();
    expect(
      calculateEstimate(
        { roomType: "kitchen", sqft: 180, tier: "essential", options: [] },
        rates,
      ).lineItems[0].label,
    ).toBe("Kitchen, 180 sq ft, Essential finish");
    expect(
      calculateEstimate(
        { roomType: "guest-bath", sqft: 60, tier: "bespoke", options: [] },
        rates,
      ).lineItems[0].label,
    ).toBe("Guest bath, 60 sq ft, Bespoke finish");
  });
});

describe("calculateEstimate rules", () => {
  it("lists selected options after the base in rates order, whatever the input order", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(
      withInput({
        options: ["wall-relocation", "lighting-design", "heated-floors"],
      }),
      await loadRates(),
    );
    expect(r.lineItems.map((l) => l.label)).toEqual([
      "Primary bath, 120 sq ft, Premium finish",
      "Heated floors",
      "Lighting design",
      "Wall relocation",
    ]);
    expect(r.lineItems.slice(1).map((l) => l.amount)).toEqual([
      3200, 4800, 7500,
    ]);
    expect(r.subtotal).toBe(89100 + 3200 + 4800 + 7500);
  });

  it("the subtotal is the sum of the line items", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(
      {
        roomType: "kitchen",
        sqft: 240,
        tier: "bespoke",
        options: ["custom-cabinetry", "heated-floors"],
      },
      await loadRates(),
    );
    expect(r.lineItems.reduce((n, l) => n + l.amount, 0)).toBe(r.subtotal);
    expect(r.lineItems.map((l) => l.label)).toEqual([
      "Kitchen, 240 sq ft, Bespoke finish",
      "Heated floors",
      "Custom cabinetry",
    ]);
  });

  it("amounts are whole dollars and low/high are multiples of 100 around the subtotal", async () => {
    const { calculateEstimate } = await loadLib();
    const rates = await loadRates();
    for (const roomType of ["kitchen", "primary-bath", "guest-bath"]) {
      for (const tier of ["essential", "premium", "bespoke"]) {
        for (const sqft of [30, 31, 77, 143, 899, 1500]) {
          const r = calculateEstimate(
            { roomType, sqft, tier, options: [] },
            rates,
          );
          const at = `${roomType} ${tier} ${sqft}`;
          expect(Number.isInteger(r.lineItems[0].amount), at).toBe(true);
          expect(r.low % 100, `${at} low`).toBe(0);
          expect(r.high % 100, `${at} high`).toBe(0);
          expect(r.low, `${at} low <= subtotal`).toBeLessThanOrEqual(
            r.subtotal,
          );
          expect(r.high, `${at} high >= subtotal`).toBeGreaterThanOrEqual(
            r.subtotal,
          );
          expect(Math.abs(r.low - r.subtotal * 0.88), at).toBeLessThanOrEqual(
            50,
          );
          expect(Math.abs(r.high - r.subtotal * 1.12), at).toBeLessThanOrEqual(
            50,
          );
        }
      }
    }
  });

  it("rounds low and high to the nearest 100 (kitchen, 31 sq ft, essential: 13950 gives 12300 to 15600)", async () => {
    const { calculateEstimate } = await loadLib();
    const r = calculateEstimate(
      { roomType: "kitchen", sqft: 31, tier: "essential", options: [] },
      await loadRates(),
    );
    expect(r.subtotal).toBe(13950);
    expect(r.low).toBe(12300);
    expect(r.high).toBe(15600);
  });

  it("echoes the input and is deterministic", async () => {
    const { calculateEstimate } = await loadLib();
    const rates = await loadRates();
    const input = withInput({ options: ["heated-floors"] });
    const a = calculateEstimate(input, rates);
    const b = calculateEstimate(input, rates);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(a.input).toEqual(input);
  });

  it("does not mutate its input", async () => {
    const { calculateEstimate } = await loadLib();
    const input = withInput({ options: ["lighting-design", "heated-floors"] });
    const copy = JSON.parse(JSON.stringify(input));
    calculateEstimate(input, await loadRates());
    expect(input).toEqual(copy);
  });
});

describe("parseEstimateInput", () => {
  const valid = () => ({
    roomType: "primary-bath",
    sqft: 120,
    tier: "premium",
    options: ["heated-floors"],
  });

  it("accepts a valid body", async () => {
    const { parseEstimateInput } = await loadLib();
    const r = parseEstimateInput(valid(), await loadRates());
    expect(r).toEqual({ ok: true, input: valid() });
  });

  it("accepts the sqft bounds 30 and 1500 and an empty options array", async () => {
    const { parseEstimateInput } = await loadLib();
    const rates = await loadRates();
    for (const sqft of [30, 1500]) {
      const r = parseEstimateInput({ ...valid(), sqft, options: [] }, rates);
      expect(r.ok, `sqft ${sqft}`).toBe(true);
    }
  });

  const bad: [string, (v: Record<string, unknown>) => unknown][] = [
    ["sqft 29", (v) => ({ ...v, sqft: 29 })],
    ["sqft 1501", (v) => ({ ...v, sqft: 1501 })],
    ["sqft 120.5", (v) => ({ ...v, sqft: 120.5 })],
    ['sqft "120" as a string', (v) => ({ ...v, sqft: "120" })],
    ["sqft NaN", (v) => ({ ...v, sqft: Number.NaN })],
    ["sqft missing", (v) => ({ ...v, sqft: undefined })],
    ["an unknown room", (v) => ({ ...v, roomType: "garage" })],
    ["a missing room", (v) => ({ ...v, roomType: undefined })],
    ["an unknown tier", (v) => ({ ...v, tier: "gold" })],
    ["an unknown option", (v) => ({ ...v, options: ["sauna"] })],
    [
      "an option that does not apply to the room (steam shower in a kitchen)",
      (v) => ({ ...v, roomType: "kitchen", options: ["steam-shower"] }),
    ],
    [
      "an option that does not apply to the room (cabinetry in a bath)",
      (v) => ({ ...v, options: ["custom-cabinetry"] }),
    ],
    [
      "duplicate options",
      (v) => ({ ...v, options: ["heated-floors", "heated-floors"] }),
    ],
    [
      "options that are not an array",
      (v) => ({ ...v, options: "heated-floors" }),
    ],
    ["a non-string option", (v) => ({ ...v, options: [3200] })],
    ["null", () => null],
    ["an array", () => []],
    ["a string", () => "primary-bath"],
  ];
  for (const [name, make] of bad) {
    it(`rejects ${name} with status 400 and a message`, async () => {
      const { parseEstimateInput } = await loadLib();
      const r = parseEstimateInput(make(valid()), await loadRates());
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.status).toBe(400);
        expect(typeof r.error).toBe("string");
        expect(r.error.trim()).not.toBe("");
      }
    });
  }
});

describe("optionsFor and pruneOptions", () => {
  const ids = (list: { id: string }[]) => list.map((o) => o.id);

  it("optionsFor lists the options that apply, in rates order", async () => {
    const { optionsFor } = await loadLib();
    const rates = await loadRates();
    expect(ids(optionsFor("kitchen", rates))).toEqual([
      "heated-floors",
      "custom-cabinetry",
      "lighting-design",
      "wall-relocation",
    ]);
    expect(ids(optionsFor("primary-bath", rates))).toEqual([
      "heated-floors",
      "steam-shower",
      "lighting-design",
      "wall-relocation",
    ]);
    expect(ids(optionsFor("guest-bath", rates))).toEqual([
      "heated-floors",
      "lighting-design",
      "wall-relocation",
    ]);
  });

  it("pruneOptions drops options that do not apply to the room and keeps the rest", async () => {
    const { pruneOptions } = await loadLib();
    const pruned = pruneOptions(
      {
        roomType: "kitchen",
        sqft: 150,
        tier: "premium",
        options: ["heated-floors", "steam-shower", "lighting-design"],
      },
      await loadRates(),
    );
    expect(pruned.options).toEqual(["heated-floors", "lighting-design"]);
    expect(pruned.roomType).toBe("kitchen");
    expect(pruned.sqft).toBe(150);
    expect(pruned.tier).toBe("premium");
  });

  it("pruneOptions leaves a valid selection alone and does not mutate", async () => {
    const { pruneOptions } = await loadLib();
    const input = withInput({ options: ["steam-shower"] });
    const pruned = pruneOptions(input, await loadRates());
    expect(pruned.options).toEqual(["steam-shower"]);
    expect(input.options).toEqual(["steam-shower"]);
  });
});

describe("estimate query string", () => {
  it("toEstimateQuery writes room, sqft, tier and options", async () => {
    const { toEstimateQuery } = await loadLib();
    expect(toEstimateQuery(withInput({ options: ["heated-floors"] }))).toBe(
      "room=primary-bath&sqft=120&tier=premium&options=heated-floors",
    );
  });

  it("toEstimateQuery omits options when there are none", async () => {
    const { toEstimateQuery } = await loadLib();
    expect(toEstimateQuery(PRIMARY_120)).toBe(
      "room=primary-bath&sqft=120&tier=premium",
    );
  });

  it("round-trips through parseEstimateQuery, with options in rates order", async () => {
    const { parseEstimateQuery, toEstimateQuery } = await loadLib();
    const rates = await loadRates();
    const input = withInput({
      options: ["wall-relocation", "heated-floors", "lighting-design"],
    });
    const back = parseEstimateQuery(
      new URLSearchParams(toEstimateQuery(input)),
      rates,
    );
    expect(back).toEqual({
      ...input,
      options: ["heated-floors", "lighting-design", "wall-relocation"],
    });
  });

  it("round-trips an input without options", async () => {
    const { parseEstimateQuery, toEstimateQuery } = await loadLib();
    const back = parseEstimateQuery(
      new URLSearchParams(toEstimateQuery(PRIMARY_120)),
      await loadRates(),
    );
    expect(back).toEqual(PRIMARY_120);
  });

  it("parseEstimateQuery reads the handoff link and treats `options=` as none", async () => {
    const { parseEstimateQuery } = await loadLib();
    const rates = await loadRates();
    expect(
      parseEstimateQuery(
        new URLSearchParams(
          "room=primary-bath&sqft=120&tier=premium&options=heated-floors",
        ),
        rates,
      ),
    ).toEqual(withInput({ options: ["heated-floors"] }));
    expect(
      parseEstimateQuery(
        new URLSearchParams("room=primary-bath&sqft=120&tier=premium&options="),
        rates,
      ),
    ).toEqual(PRIMARY_120);
  });

  const nulls: [string, string][] = [
    ["an empty query", ""],
    ["a missing room", "sqft=120&tier=premium"],
    ["a missing sqft", "room=primary-bath&tier=premium"],
    ["a missing tier", "room=primary-bath&sqft=120"],
    ["an unknown tier", "room=primary-bath&sqft=120&tier=gold"],
    ["an unknown room", "room=garage&sqft=120&tier=premium"],
    ["sqft below range", "room=primary-bath&sqft=5&tier=premium"],
    ["sqft above range", "room=primary-bath&sqft=1501&tier=premium"],
    ["fractional sqft", "room=primary-bath&sqft=120.5&tier=premium"],
    ["exponent sqft", "room=primary-bath&sqft=1e3&tier=premium"],
    ["non-numeric sqft", "room=primary-bath&sqft=12a&tier=premium"],
    [
      "an unknown option",
      "room=primary-bath&sqft=120&tier=premium&options=sauna",
    ],
    [
      "an option that does not apply to the room",
      "room=kitchen&sqft=120&tier=premium&options=steam-shower",
    ],
  ];
  for (const [name, query] of nulls) {
    it(`parseEstimateQuery returns null for ${name}`, async () => {
      const { parseEstimateQuery } = await loadLib();
      expect(
        parseEstimateQuery(new URLSearchParams(query), await loadRates()),
      ).toBeNull();
    });
  }
});

describe("formatting", () => {
  it("formatUSD uses a dollar sign and thousands separators", async () => {
    const { formatUSD } = await loadLib();
    expect(formatUSD(78400)).toBe("$78,400");
    expect(formatUSD(900)).toBe("$900");
    expect(formatUSD(1250000)).toBe("$1,250,000");
  });

  it("formatRange joins the ends with an en dash and spaces", async () => {
    const { formatRange } = await loadLib();
    expect(formatRange(78400, 99800)).toBe("$78,400 – $99,800");
  });
});
