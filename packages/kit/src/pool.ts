/**
 * Small, dependency-free object pool for entities / projectiles / particles.
 * Pure data-structure helper: no DOM, no timers — safe inside kernels or apps.
 */
export interface PoolOptions<T> {
  factory: () => T;
  /** Called before an item is handed back to the pool (clear fields, detach listeners). */
  reset?: (item: T) => void;
  /** Items created up-front. */
  initial?: number;
  /** Hard cap on total created items. Exceeding it makes acquire() throw. */
  max?: number;
}

export interface PoolStats {
  created: number;
  free: number;
  active: number;
  max: number;
}

export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly factory: () => T;
  private readonly reset?: (item: T) => void;
  private readonly max: number;
  private createdCount = 0;

  constructor(options: PoolOptions<T>) {
    this.factory = options.factory;
    this.reset = options.reset;
    this.max = Number.isFinite(options.max) ? Math.max(0, Math.floor(options.max as number)) : Number.POSITIVE_INFINITY;
    const initial = Math.max(0, Math.floor(options.initial ?? 0));
    for (let i = 0; i < initial; i++) this.items.push(this.create());
  }

  /** Number of items created over the pool's lifetime. */
  get created(): number {
    return this.createdCount;
  }

  /** Number of items currently sitting in the free list. */
  get free(): number {
    return this.items.length;
  }

  get active(): number {
    return this.createdCount - this.items.length;
  }

  /** Pre-creates `count` items (capped by max). Returns how many were actually added. */
  prewarm(count: number): number {
    let added = 0;
    for (let i = 0; i < Math.max(0, Math.floor(count)); i++) {
      if (this.createdCount >= this.max) break;
      this.items.push(this.create());
      added++;
    }
    return added;
  }

  acquire(): T {
    const free = this.items.pop();
    if (free !== undefined) return free;
    if (this.createdCount >= this.max) throw new Error('ObjectPool exhausted');
    return this.create();
  }

  release(item: T): void {
    if (this.items.includes(item)) return; // guard against double release
    this.reset?.(item);
    if (this.items.length < this.createdCount) this.items.push(item);
    // Releasing an item that is not tracked is a no-op: the pool never grows
    // beyond what it created, so free <= created always holds.
  }

  /** Drops every pooled item (active items stay alive until released, then become no-ops). */
  clear(): void {
    this.items.length = 0;
    this.createdCount = 0;
  }

  stats(): PoolStats {
    return { created: this.createdCount, free: this.items.length, active: this.active, max: this.max };
  }

  private create(): T {
    this.createdCount++;
    return this.factory();
  }
}