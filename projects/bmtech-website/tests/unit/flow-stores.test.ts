import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createFlowStores } from "../../src/core/flow/stores";
import { ROI_DEFAULTS } from "../../src/core/roi";
import { clearAll, type StorageLike } from "../../src/core/store";

function fakeStorage() {
  const m = new Map<string, string>();
  const s: StorageLike & { map: Map<string, string> } = {
    map: m,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
  return s;
}

let storage: ReturnType<typeof fakeStorage>;
const g = globalThis as { window?: unknown };

beforeEach(() => {
  storage = fakeStorage();
  g.window = { localStorage: storage };
});
afterEach(() => {
  delete g.window;
});

describe("createFlowStores", () => {
  it("exposes the five stores with sensible defaults", () => {
    const s = createFlowStores("blueprint", "harness-");
    expect(Object.keys(s).sort()).toEqual(["answers", "intake", "roi", "slot", "step"]);
    expect(s.step.get()).toBe("roi");
    expect(s.roi.get()).toEqual(ROI_DEFAULTS);
    expect(s.intake.get()).toEqual({
      industryId: null,
      functionId: null,
      teamSize: null,
      goal: null,
    });
    expect(s.answers.get()).toEqual({});
    expect(s.slot.get()).toBeNull();
    for (const x of Object.values(s)) x.dispose();
  });

  it("persists under bmtech:<concept>:<prefix><name> keys", () => {
    const s = createFlowStores("blueprint", "harness-");
    s.step.set("intake");
    s.roi.set({ ...ROI_DEFAULTS, people: 9 });
    s.intake.set({ industryId: null, functionId: null, teamSize: "11-50", goal: null });
    s.answers.set({ "process-1": 2 });
    s.slot.set({ slotId: "2027-03-04T10:00", referenceCode: "SIM-X" });
    expect([...storage.map.keys()].sort()).toEqual([
      "bmtech:blueprint:harness-answers",
      "bmtech:blueprint:harness-intake",
      "bmtech:blueprint:harness-roi",
      "bmtech:blueprint:harness-slot",
      "bmtech:blueprint:harness-step",
    ]);
    for (const x of Object.values(s)) x.dispose();
  });

  it("uses no prefix by default and the control-room concept namespace", () => {
    const s = createFlowStores("control-room");
    s.step.set("result");
    expect([...storage.map.keys()]).toEqual(["bmtech:control-room:step"]);
    for (const x of Object.values(s)) x.dispose();
  });

  it("restores saved values in a fresh set of stores", () => {
    const a = createFlowStores("blueprint", "harness-");
    a.step.set("assessment");
    a.answers.set({ "data-1": 3 });
    for (const x of Object.values(a)) x.dispose();
    const b = createFlowStores("blueprint", "harness-");
    expect(b.step.get()).toBe("assessment");
    expect(b.answers.get()).toEqual({ "data-1": 3 });
    for (const x of Object.values(b)) x.dispose();
  });

  it("falls back to defaults for corrupt stored values", () => {
    storage.setItem("bmtech:blueprint:harness-step", JSON.stringify({ v: 1, data: "not-a-step" }));
    storage.setItem(
      "bmtech:blueprint:harness-answers",
      JSON.stringify({ v: 1, data: { bogus: 99 } }),
    );
    const s = createFlowStores("blueprint", "harness-");
    expect(s.step.get()).toBe("roi");
    expect(s.answers.get()).toEqual({});
    for (const x of Object.values(s)) x.dispose();
  });

  it("clearAll removes every flow key and resets the stores", () => {
    const s = createFlowStores("blueprint", "harness-");
    s.step.set("schedule");
    s.roi.set({ ...ROI_DEFAULTS, people: 12 });
    s.slot.set({ slotId: "2027-03-04T10:00", referenceCode: "SIM-X" });
    const r = clearAll(storage);
    expect(r.removedKeys).toBe(3);
    expect(storage.map.size).toBe(0);
    expect(s.step.get()).toBe("roi");
    expect(s.roi.get()).toEqual(ROI_DEFAULTS);
    expect(s.slot.get()).toBeNull();
    for (const x of Object.values(s)) x.dispose();
  });
});
