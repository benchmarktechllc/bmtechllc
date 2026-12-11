/**
 * In-memory failure counter: a key is blocked once it has `limit` failures
 * inside a fixed window that starts at its first failure. Memory is bounded:
 * expired keys are dropped, and past `maxKeys` the oldest are evicted. It
 * lives in one server process, which is how the dashboard runs.
 */
export interface FailureLimiterOptions {
  limit: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}

export class FailureLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private readonly maxKeys: number;
  private readonly now: () => number;

  constructor(private readonly opts: FailureLimiterOptions) {
    this.maxKeys = opts.maxKeys ?? 10_000;
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    return this.hits.size;
  }

  check(key: string): { blocked: boolean; retryAfterSeconds: number } {
    const entry = this.hits.get(key);
    const now = this.now();
    if (!entry || now >= entry.resetAt) {
      if (entry) this.hits.delete(key);
      return { blocked: false, retryAfterSeconds: 0 };
    }
    return {
      blocked: entry.count >= this.opts.limit,
      retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  record(key: string): void {
    const now = this.now();
    const entry = this.hits.get(key);
    if (entry && now < entry.resetAt) {
      entry.count += 1;
      return;
    }
    this.hits.delete(key);
    if (this.hits.size >= this.maxKeys) this.evict(now);
    this.hits.set(key, { count: 1, resetAt: now + this.opts.windowMs });
  }

  reset(key: string): void {
    this.hits.delete(key);
  }

  private evict(now: number): void {
    for (const [k, v] of this.hits) if (now >= v.resetAt) this.hits.delete(k);
    // Maps iterate oldest first.
    for (const k of this.hits.keys()) {
      if (this.hits.size < this.maxKeys) break;
      this.hits.delete(k);
    }
  }
}
