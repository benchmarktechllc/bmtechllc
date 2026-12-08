import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONCEPTS,
  STORE_VERSION,
  clearAll,
  createStore,
  type StorageLike,
} from "../../src/core/store";

interface Data {
  n: number;
}
const defaults: Data = { n: 0 };
const validate = (x: unknown): x is Data =>
  typeof x === "object" && x !== null && typeof (x as { n?: unknown }).n === "number";

function fake(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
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
const quota = () => Object.assign(new Error("full"), { name: "QuotaExceededError" });
const mk = (
  storage: StorageLike,
  concept: "blueprint" | "control-room" = "blueprint",
  name = "t",
) => createStore<Data>({ concept, name, defaults, validate, storage });

let storage: ReturnType<typeof fake>;
beforeEach(() => {
  storage = fake();
});

describe("constants", () => {
  it("exposes concepts and version", () => {
    expect([...CONCEPTS].sort()).toEqual(["blueprint", "control-room"]);
    expect(STORE_VERSION).toBe(1);
  });
});

describe("persistent mode", () => {
  it("returns defaults when empty and is persistent", () => {
    const s = mk(storage);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "persistent", showNotice: false });
  });
  it("round-trips and stores an {v,data} envelope under bmtech:concept:name", () => {
    const s = mk(storage);
    s.set({ n: 5 });
    expect(s.get()).toEqual({ n: 5 });
    expect(JSON.parse(storage.map.get("bmtech:blueprint:t")!)).toEqual({
      v: STORE_VERSION,
      data: { n: 5 },
    });
    expect(mk(storage).get()).toEqual({ n: 5 });
  });
  it("isolates concepts and names", () => {
    mk(storage, "blueprint").set({ n: 1 });
    mk(storage, "control-room").set({ n: 2 });
    mk(storage, "blueprint", "other").set({ n: 3 });
    expect(mk(storage, "blueprint").get()).toEqual({ n: 1 });
    expect(mk(storage, "control-room").get()).toEqual({ n: 2 });
    expect(mk(storage, "blueprint", "other").get()).toEqual({ n: 3 });
    expect([...storage.map.keys()].sort()).toEqual([
      "bmtech:blueprint:other",
      "bmtech:blueprint:t",
      "bmtech:control-room:t",
    ]);
  });
  it("reset restores defaults and removes the key", () => {
    const s = mk(storage);
    s.set({ n: 9 });
    s.reset();
    expect(s.get()).toEqual(defaults);
    expect(storage.map.has("bmtech:blueprint:t")).toBe(false);
  });
});

describe("fallback to memory", () => {
  it("unavailable: storage that throws", () => {
    const bad: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
      key: () => {
        throw new Error("denied");
      },
      length: 0,
    };
    const s = mk(bad);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "memory", reason: "unavailable", showNotice: true });
    s.set({ n: 4 });
    expect(s.get()).toEqual({ n: 4 });
    expect(() => s.reset()).not.toThrow();
  });
  it("no window and no storage: memory, no notice", () => {
    const s = createStore<Data>({ concept: "blueprint", name: "t", defaults, validate });
    expect(s.status()).toMatchObject({ mode: "memory", showNotice: false });
    s.set({ n: 2 });
    expect(s.get()).toEqual({ n: 2 });
  });
  describe("default storage via window", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });
    it("window.localStorage getter throws: unavailable with notice", () => {
      const win = {};
      Object.defineProperty(win, "localStorage", {
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      });
      vi.stubGlobal("window", win);
      const s = createStore<Data>({ concept: "blueprint", name: "t", defaults, validate });
      expect(s.get()).toEqual(defaults);
      expect(s.status()).toMatchObject({ mode: "memory", reason: "unavailable", showNotice: true });
      s.set({ n: 3 });
      expect(s.get()).toEqual({ n: 3 });
    });
    it("no window: memory with no reason and no notice", () => {
      vi.stubGlobal("window", undefined);
      const s = createStore<Data>({ concept: "blueprint", name: "t", defaults, validate });
      const st = s.status();
      expect(st.mode).toBe("memory");
      expect(st.reason).toBeUndefined();
      expect(st.showNotice).toBe(false);
    });
  });
  it("full: QuotaExceededError keeps data in memory", () => {
    const s = mk(storage);
    storage.setItem = () => {
      throw quota();
    };
    expect(() => s.set({ n: 7 })).not.toThrow();
    expect(s.get()).toEqual({ n: 7 });
    expect(s.status()).toMatchObject({ mode: "memory", reason: "full", showNotice: true });
  });
  it("corrupt: invalid JSON", () => {
    storage.map.set("bmtech:blueprint:t", "{not json");
    const s = mk(storage);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "memory", reason: "corrupt", showNotice: true });
  });
  it("corrupt: validate fails", () => {
    storage.map.set("bmtech:blueprint:t", JSON.stringify({ v: STORE_VERSION, data: { n: "x" } }));
    const s = mk(storage);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "memory", reason: "corrupt" });
  });
  it("corrupt: wrong envelope shape (null, array, missing v)", () => {
    for (const raw of ["null", "[]", '{"data":{"n":1}}', '"x"']) {
      const st = fake({ "bmtech:blueprint:t": raw });
      expect(mk(st).status()).toMatchObject({ mode: "memory", reason: "corrupt" });
    }
  });
  it("version: older version", () => {
    storage.map.set("bmtech:blueprint:t", JSON.stringify({ v: STORE_VERSION - 1, data: { n: 1 } }));
    const s = mk(storage);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "memory", reason: "version", showNotice: true });
  });
  it("memory mode stays until clearAll; writes do not touch storage", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    s.set({ n: 3 });
    expect(s.get()).toEqual({ n: 3 });
    expect(s.status().mode).toBe("memory");
    expect(storage.map.get("bmtech:blueprint:t")).toBe("{bad");
  });
  it("dismissNotice hides the notice but keeps mode and reason", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    s.dismissNotice();
    expect(s.status()).toMatchObject({ mode: "memory", reason: "corrupt", showNotice: false });
  });
});

describe("subscribe", () => {
  it("fires on set and clearAll; unsubscribe stops it", () => {
    const s = mk(storage);
    let calls = 0;
    const off = s.subscribe(() => void calls++);
    s.set({ n: 1 });
    expect(calls).toBe(1);
    clearAll(storage);
    expect(calls).toBeGreaterThanOrEqual(2);
    off();
    const before = calls;
    s.set({ n: 2 });
    expect(calls).toBe(before);
  });
});

describe("clearAll", () => {
  it("removes only bmtech concept keys, reports counts, resets live stores", () => {
    const a = mk(storage, "blueprint");
    const b = mk(storage, "control-room");
    a.set({ n: 1 });
    b.set({ n: 2 });
    storage.map.set("bmtech:blueprint:extra", "{}");
    storage.map.set("other:key", "keep");
    storage.map.set("bmtech:unknown:x", "keep2");
    const r = clearAll(storage);
    expect(r.removedKeys).toBe(3);
    expect([...r.clearedConcepts].sort()).toEqual(["blueprint", "control-room"]);
    expect([...storage.map.keys()].sort()).toEqual(["bmtech:unknown:x", "other:key"]);
    expect(a.get()).toEqual(defaults);
    expect(b.get()).toEqual(defaults);
  });
  it("on empty storage removes nothing", () => {
    expect(clearAll(storage).removedKeys).toBe(0);
  });
  it("restores persistent mode after corrupt data", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    expect(s.status().mode).toBe("memory");
    clearAll(storage);
    expect(s.status()).toMatchObject({ mode: "persistent", showNotice: false });
    s.set({ n: 8 });
    expect(JSON.parse(storage.map.get("bmtech:blueprint:t")!).data).toEqual({ n: 8 });
  });
  it("does not throw on broken storage", () => {
    const bad: StorageLike = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {
        throw new Error("x");
      },
      key: () => {
        throw new Error("x");
      },
      length: 1,
    };
    expect(() => clearAll(bad)).not.toThrow();
  });
});

describe("S1: server snapshots", () => {
  it("no window/storage: get() equals defaults", () => {
    const s = createStore<Data>({ concept: "blueprint", name: "t", defaults, validate });
    expect(s.get()).toEqual(defaults);
  });
  it("getServerSnapshot/getServerStatus are stable and ignore persisted data", () => {
    storage.map.set("bmtech:blueprint:t", JSON.stringify({ v: STORE_VERSION, data: { n: 42 } }));
    const s = mk(storage);
    expect(s.get()).toEqual({ n: 42 });
    expect(s.getServerSnapshot()).toBe(s.getServerSnapshot());
    expect(s.getServerSnapshot()).toEqual(defaults);
    expect(s.getServerStatus()).toBe(s.getServerStatus());
    expect(s.getServerStatus()).toEqual({ mode: "memory", showNotice: false });
    expect(s.getServerStatus().reason).toBeUndefined();
  });
  it("server snapshot is unaffected by set()", () => {
    const s = mk(storage);
    const before = s.getServerSnapshot();
    s.set({ n: 5 });
    expect(s.getServerSnapshot()).toBe(before);
    expect(s.getServerSnapshot()).toEqual(defaults);
  });
});

describe("S2: newer version", () => {
  it("v > STORE_VERSION => memory/version, raw key untouched", () => {
    const raw = JSON.stringify({ v: STORE_VERSION + 1, data: { n: 1 } });
    storage.map.set("bmtech:blueprint:t", raw);
    const s = mk(storage);
    expect(s.get()).toEqual(defaults);
    expect(s.status()).toMatchObject({ mode: "memory", reason: "version", showNotice: true });
    s.set({ n: 2 });
    expect(s.get()).toEqual({ n: 2 });
    expect(storage.map.get("bmtech:blueprint:t")).toBe(raw);
  });
});

describe("S3: clearAll per-key resilience", () => {
  it("continues past a failing removeItem; counts only actual removals", () => {
    storage.map.set("bmtech:blueprint:a", "1");
    storage.map.set("bmtech:blueprint:b", "2");
    storage.map.set("bmtech:control-room:c", "3");
    storage.map.set("other", "keep");
    const orig = storage.removeItem;
    storage.removeItem = (k) => {
      if (k === "bmtech:blueprint:b") throw new Error("denied");
      orig(k);
    };
    let r!: ReturnType<typeof clearAll>;
    expect(() => (r = clearAll(storage))).not.toThrow();
    expect(r.removedKeys).toBe(2);
    expect([...storage.map.keys()].sort()).toEqual(["bmtech:blueprint:b", "other"]);
    expect(r.clearedConcepts).toEqual(["blueprint", "control-room"]);
  });
  it("all removals failing: 0 removed, no concepts cleared, no throw", () => {
    storage.map.set("bmtech:blueprint:a", "1");
    storage.removeItem = () => {
      throw new Error("denied");
    };
    const r = clearAll(storage);
    expect(r.removedKeys).toBe(0);
    expect(r.clearedConcepts).toEqual([]);
    expect(storage.map.has("bmtech:blueprint:a")).toBe(true);
  });
});

describe("S4: dispose", () => {
  it("disposed store is no longer reset/notified by clearAll; others still are", () => {
    const a = mk(storage, "blueprint", "a");
    const b = mk(storage, "blueprint", "b");
    a.set({ n: 1 });
    b.set({ n: 2 });
    let ca = 0;
    let cb = 0;
    a.subscribe(() => void ca++);
    b.subscribe(() => void cb++);
    a.dispose();
    const caAfterDispose = ca;
    clearAll(storage);
    expect(ca).toBe(caAfterDispose);
    expect(cb).toBe(1);
    expect(b.get()).toEqual(defaults);
  });
  it("dispose drops listeners (set no longer notifies)", () => {
    const s = mk(storage);
    let calls = 0;
    s.subscribe(() => void calls++);
    s.dispose();
    s.set({ n: 3 });
    expect(calls).toBe(0);
  });
  it("dispose is idempotent; many create/dispose cycles do not affect others", () => {
    const keep = mk(storage, "control-room", "keep");
    keep.set({ n: 7 });
    let calls = 0;
    keep.subscribe(() => void calls++);
    for (let i = 0; i < 200; i++) {
      const t = mk(storage, "blueprint", `tmp${i}`);
      t.get();
      t.dispose();
      expect(() => t.dispose()).not.toThrow();
    }
    expect(keep.get()).toEqual({ n: 7 });
    clearAll(storage);
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(keep.get()).toEqual(defaults);
  });
});

describe("S5: snapshot stability", () => {
  it("get() and status() are referentially stable between changes", () => {
    const s = mk(storage);
    expect(s.get()).toBe(s.get());
    expect(s.status()).toBe(s.status());
    const st = s.status();
    s.set({ n: 1 });
    expect(s.status()).toBe(st);
    expect(s.get()).toBe(s.get());
  });
  it("status identity changes after a failing set", () => {
    const s = mk(storage);
    const before = s.status();
    storage.setItem = () => {
      throw quota();
    };
    s.set({ n: 1 });
    const after = s.status();
    expect(after).not.toBe(before);
    expect(s.status()).toBe(after);
  });
  it("status identity changes after dismissNotice and clearAll", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    const a = s.status();
    s.dismissNotice();
    const b = s.status();
    expect(b).not.toBe(a);
    expect(b.showNotice).toBe(false);
    expect(s.status()).toBe(b);
    clearAll(storage);
    const c = s.status();
    expect(c).not.toBe(b);
    expect(s.status()).toBe(c);
  });
  it("dismissNotice twice notifies only the first time", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    let calls = 0;
    s.subscribe(() => void calls++);
    s.dismissNotice();
    expect(calls).toBe(1);
    s.dismissNotice();
    expect(calls).toBe(1);
  });
  it("dismissNotice when there is no notice does not notify", () => {
    const s = mk(storage);
    let calls = 0;
    s.subscribe(() => void calls++);
    s.dismissNotice();
    expect(calls).toBe(0);
  });
  it("dismissNotice then clearAll reflects a fresh probe (persistent, no notice)", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    s.dismissNotice();
    clearAll(storage);
    expect(s.status()).toMatchObject({ mode: "persistent", showNotice: false });
    expect(s.status().reason).toBeUndefined();
  });
  it("dismissNotice then clearAll with storage still corrupt re-shows the notice", () => {
    storage.map.set("bmtech:blueprint:t", "{bad");
    const s = mk(storage);
    s.dismissNotice();
    const orig = storage.removeItem;
    storage.removeItem = () => {
      throw new Error("denied");
    };
    clearAll(storage);
    storage.removeItem = orig;
    expect(s.status()).toMatchObject({ mode: "memory", reason: "corrupt", showNotice: true });
  });
  it("store created with no window, then used", () => {
    const s = createStore<Data>({ concept: "blueprint", name: "t", defaults, validate });
    const st = s.status();
    expect(st).toBe(s.status());
    s.set({ n: 1 });
    expect(s.get()).toBe(s.get());
    expect(s.status()).toBe(st);
    expect(s.status()).toMatchObject({ mode: "memory", showNotice: false });
  });
});
