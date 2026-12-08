export const CONCEPTS = ["blueprint", "control-room"] as const;
export type Concept = (typeof CONCEPTS)[number];
export const STORE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export type FallbackReason = "unavailable" | "full" | "corrupt" | "version";

export interface StoreStatus {
  mode: "persistent" | "memory";
  reason?: FallbackReason;
  showNotice: boolean;
}

export interface StoreOptions<T> {
  concept: Concept;
  name: string;
  defaults: T;
  validate: (x: unknown) => x is T;
  storage?: StorageLike;
}

export interface Store<T> {
  get(): T;
  set(value: T): void;
  reset(): void;
  status(): StoreStatus;
  dismissNotice(): void;
  /** Server/prerender snapshot for useSyncExternalStore: always the defaults, stable reference. */
  getServerSnapshot(): T;
  /** Server/prerender status: memory mode, no reason, no notice. Stable reference. */
  getServerStatus(): StoreStatus;
  /** Remove this store from the live registry and drop its listeners. Idempotent. */
  dispose(): void;
  /** Shaped for useSyncExternalStore: returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

const PREFIX = "bmtech";
const live = new Set<{ concept: Concept; invalidate: () => void }>();

const denied = (): never => {
  throw new DOMException("Storage access denied", "SecurityError");
};
/** Stand-in used when reading window.localStorage itself throws: every call fails, so the store reports `unavailable`. */
const deniedStorage: StorageLike = {
  getItem: denied,
  setItem: denied,
  removeItem: denied,
  key: denied,
  length: 0,
};

function defaultStorage(): StorageLike | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return deniedStorage;
  }
}

export function createStore<T>(opts: StoreOptions<T>): Store<T> {
  const key = `${PREFIX}:${opts.concept}:${opts.name}`;
  const listeners = new Set<() => void>();
  let ready = false;
  let data = opts.defaults;
  let storage: StorageLike | undefined;
  let mode: StoreStatus["mode"] = "memory";
  let reason: FallbackReason | undefined;
  let dismissed = false;
  let snapshot: StoreStatus = { mode, showNotice: false };

  const publish = () => {
    snapshot = {
      mode,
      ...(reason ? { reason } : {}),
      showNotice: mode === "memory" && reason !== undefined && !dismissed,
    };
  };
  const fallback = (r: FallbackReason) => {
    mode = "memory";
    reason = r;
    dismissed = false;
  };
  const serverStatus: StoreStatus = { mode: "memory", showNotice: false };
  const notify = () => {
    for (const l of [...listeners]) l();
  };

  const init = () => {
    if (ready) return;
    ready = true;
    data = opts.defaults;
    mode = "memory";
    reason = undefined;
    dismissed = false;
    storage = opts.storage ?? defaultStorage();
    if (storage) {
      try {
        const raw = storage.getItem(key);
        if (raw === null) {
          mode = "persistent";
        } else {
          const parsed: unknown = JSON.parse(raw);
          const env = parsed as { v?: unknown; data?: unknown } | null;
          if (typeof env !== "object" || env === null || Array.isArray(env) || !("v" in env)) {
            fallback("corrupt");
          } else if (typeof env.v !== "number") {
            fallback("corrupt");
          } else if (env.v !== STORE_VERSION) {
            fallback("version");
          } else if (!opts.validate(env.data)) {
            fallback("corrupt");
          } else {
            data = env.data;
            mode = "persistent";
          }
        }
      } catch (e) {
        fallback(e instanceof SyntaxError ? "corrupt" : "unavailable");
      }
    }
    publish();
  };

  const store: Store<T> = {
    get() {
      init();
      return data;
    },
    set(value) {
      init();
      data = value;
      if (mode === "persistent" && storage) {
        try {
          storage.setItem(key, JSON.stringify({ v: STORE_VERSION, data: value }));
        } catch (e) {
          fallback(e instanceof Error && e.name === "QuotaExceededError" ? "full" : "unavailable");
          publish();
        }
      }
      notify();
    },
    reset() {
      init();
      data = opts.defaults;
      if (mode === "persistent" && storage) {
        try {
          storage.removeItem(key);
        } catch {
          fallback("unavailable");
          publish();
        }
      }
      notify();
    },
    status() {
      init();
      return snapshot;
    },
    dismissNotice() {
      init();
      if (dismissed || !snapshot.showNotice) return;
      dismissed = true;
      publish();
      notify();
    },
    getServerSnapshot() {
      return opts.defaults;
    },
    getServerStatus() {
      return serverStatus;
    },
    dispose() {
      live.delete(entry);
      listeners.clear();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };

  const entry = {
    concept: opts.concept,
    invalidate: () => {
      // Re-probe storage lazily on next access.
      ready = false;
      notify();
    },
  };
  live.add(entry);
  return store;
}

/**
 * Remove every bmtech key of both concepts, reset live stores to defaults and re-probe storage.
 * Any "clear my data" flow must call this: a corrupt or version-mismatched key is left
 * untouched in memory mode (set() does not write) until clearAll removes it.
 * Continues past a failing key; never throws.
 */
export function clearAll(storage?: StorageLike): {
  removedKeys: number;
  clearedConcepts: Concept[];
} {
  const target = storage ?? defaultStorage();
  let removedKeys = 0;
  const cleared = new Set<Concept>();
  if (target) {
    const keys: string[] = [];
    try {
      for (let i = 0; i < target.length; i++) {
        const k = target.key(i);
        if (k !== null) keys.push(k);
      }
    } catch {
      // Storage unavailable: nothing to enumerate.
    }
    for (const k of keys) {
      const concept = CONCEPTS.find((c) => k.startsWith(`${PREFIX}:${c}:`));
      if (!concept) continue;
      try {
        target.removeItem(k);
        removedKeys++;
        cleared.add(concept);
      } catch {
        // Skip this key and continue with the rest.
      }
    }
  }
  for (const s of [...live]) s.invalidate();
  return { removedKeys, clearedConcepts: CONCEPTS.filter((c) => cleared.has(c)) };
}
