import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  AxisInput,
  HitStop,
  InputBuffer,
  ObjectPool,
  advanceSpawner,
  bounceVelocity,
  circleRectOverlap,
  circlesOverlap,
  clamp,
  closestPointOnRect,
  createSpawnerState,
  lerp,
  normalizeVec,
  pointInRect,
  rectsOverlap,
  resolveCircleRect,
  resolveCircles,
  separateCircleRect,
  separateCircles,
  sweepCircleRect,
  waveDuration,
  wavesDuration,
  weightedPick,
  type SpawnWave,
} from '../src/index';

describe('ObjectPool', () => {
  it('acquires fresh items and recycles released ones after reset', () => {
    let id = 0;
    const pool = new ObjectPool<{ id: number; x: number }>({
      factory: () => ({ id: ++id, x: 0 }),
      reset: (item) => {
        item.x = 0;
      },
    });
    const a = pool.acquire();
    expect(a.id).toBe(1);
    a.x = 9;
    pool.release(a);
    const b = pool.acquire();
    expect(b).toBe(a);
    expect(b.x).toBe(0);
    expect(pool.created).toBe(1);
    expect(pool.active).toBe(1);
  });

  it('prewarms up to max and reports stats', () => {
    const pool = new ObjectPool<number[]>({ factory: () => [], initial: 2, max: 4 });
    expect(pool.free).toBe(2);
    expect(pool.prewarm(10)).toBe(2);
    expect(pool.stats()).toEqual({ created: 4, free: 4, active: 0, max: 4 });
  });

  it('throws when exhausted and supports clear', () => {
    const pool = new ObjectPool<{ n: number }>({ factory: () => ({ n: 1 }), max: 1 });
    pool.acquire();
    expect(() => pool.acquire()).toThrow(/exhausted/);
    pool.clear();
    expect(pool.created).toBe(0);
    expect(pool.acquire().n).toBe(1);
  });

  it('double release does not inflate the free list', () => {
    const pool = new ObjectPool<{ n: number }>({ factory: () => ({ n: 1 }) });
    const a = pool.acquire();
    pool.release(a);
    pool.release(a);
    expect(pool.free).toBe(1);
    expect(pool.active).toBe(0);
  });
});

describe('collision helpers', () => {
  it('rect overlap / point in rect', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(rectsOverlap(a, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(rectsOverlap(a, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    expect(pointInRect(5, 5, a)).toBe(true);
    expect(pointInRect(11, 5, a)).toBe(false);
  });

  it('circle / circle-rect overlap and closest point', () => {
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 8, y: 0, r: 5 })).toBe(true);
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 5 })).toBe(false);
    const rect = { x: 0, y: 0, w: 10, h: 10 };
    expect(circleRectOverlap({ x: 12, y: 5, r: 3 }, rect)).toBe(true);
    expect(circleRectOverlap({ x: 14, y: 5, r: 3 }, rect)).toBe(false);
    expect(closestPointOnRect(14, 5, rect)).toEqual({ x: 10, y: 5 });
  });

  it('resolves a circle against a rect edge and corner with unit normals', () => {
    const rect = { x: 0, y: 0, w: 10, h: 10 };
    const edge = resolveCircleRect({ x: 12, y: 5, r: 3 }, rect);
    expect(edge).not.toBeNull();
    expect(edge?.nx).toBeCloseTo(1);
    expect(edge?.ny).toBeCloseTo(0);
    expect(edge?.depth).toBeCloseTo(1);
    expect(edge?.cx).toBe(10);

    const corner = resolveCircleRect({ x: 12, y: 12, r: 4 }, rect);
    expect(corner).not.toBeNull();
    expect(corner?.nx).toBeCloseTo(Math.SQRT1_2);
    expect(corner?.ny).toBeCloseTo(Math.SQRT1_2);
    expect(corner?.depth).toBeCloseTo(4 - Math.SQRT2 * 2);
    expect(resolveCircleRect({ x: 20, y: 20, r: 2 }, rect)).toBeNull();
  });

  it('pushes a circle out through the nearest edge when its center is inside', () => {
    const hit = resolveCircleRect({ x: 9, y: 5, r: 2 }, { x: 0, y: 0, w: 10, h: 10 });
    expect(hit?.nx).toBe(1);
    expect(hit?.depth).toBeCloseTo(3);
    const c = { x: 9, y: 5, r: 2 };
    separateCircleRect(c, { x: 0, y: 0, w: 10, h: 10 });
    expect(c.x).toBeCloseTo(12);
  });

  it('resolves two circles and separates both equally', () => {
    const a = { x: 0, y: 0, r: 3 };
    const b = { x: 4, y: 0, r: 3 };
    const hit = resolveCircles(a, b);
    expect(hit?.nx).toBeCloseTo(-1);
    expect(hit?.depth).toBeCloseTo(2);
    expect(resolveCircles(a, { x: 10, y: 0, r: 3 })).toBeNull();
    separateCircles(a, b);
    expect(a.x).toBeCloseTo(-1);
    expect(b.x).toBeCloseTo(5);
  });

  it('bounces velocity with restitution and normalizes vectors', () => {
    const out = bounceVelocity({ x: 4, y: -2 }, { x: 0, y: 1 }, 1);
    expect(out.x).toBeCloseTo(4);
    expect(out.y).toBeCloseTo(2);
    const damped = bounceVelocity({ x: 4, y: -2 }, { x: 0, y: 1 }, 0.5);
    expect(damped.y).toBeCloseTo(1);
    expect(normalizeVec(0, 0)).toEqual({ x: 0, y: 0 });
    const n = normalizeVec(3, 4);
    expect(n.x).toBeCloseTo(0.6);
    expect(n.y).toBeCloseTo(0.8);
    expect(clamp(11, 0, 10)).toBe(10);
    expect(lerp(0, 10, 0.25)).toBe(2.5);
  });

  it('sweeps fast circles across a thin rect', () => {
    const wall = { x: 50, y: 0, w: 4, h: 100 };
    expect(sweepCircleRect({ x: 0, y: 50, r: 2 }, 0.5, 0, 1000, wall)).not.toBeNull();
    expect(sweepCircleRect({ x: 0, y: 50, r: 2 }, 0.4, 0, 100, wall)).toBeNull();
    const hit = sweepCircleRect({ x: 40, y: 50, r: 2 }, 0.5, 0, 1000, wall);
    expect(hit?.nx).toBeCloseTo(-1);
    expect(hit?.ny).toBeCloseTo(0);
  });
});

describe('spawner', () => {
  const waves: SpawnWave[] = [
    { entries: [{ atMs: 0, kind: 'a' }, { atMs: 500, kind: 'b' }], restMs: 400 },
    { entries: [{ atMs: 100, kind: 'c' }, { atMs: 100, kind: 'd' }] },
  ];

  it('reports durations', () => {
    expect(waveDuration(waves[0] as SpawnWave)).toBe(500);
    expect(wavesDuration(waves)).toBe(1000);
  });

  it('emits entries in order across waves and rest periods', () => {
    let state = createSpawnerState();
    let r = advanceSpawner(state, waves, 0);
    expect(r.spawned).toEqual([]);
    r = advanceSpawner(state, waves, 100);
    expect(r.spawned.map((e) => e.kind)).toEqual(['a']);
    state = r.state;
    expect(state.waveTimeMs).toBe(100);
    expect(state.done).toBe(false);

    r = advanceSpawner(state, waves, 400);
    expect(r.spawned.map((e) => e.kind)).toEqual(['b']);
    state = r.state;
    expect(state.waveIndex).toBe(1);
    expect(state.restLeftMs).toBe(400);

    r = advanceSpawner(state, waves, 400);
    state = r.state;
    expect(r.spawned).toEqual([]);
    expect(state.restLeftMs).toBe(0);

    r = advanceSpawner(state, waves, 100);
    expect(r.spawned.map((e) => e.kind)).toEqual(['c', 'd']);
    state = r.state;
    expect(state.done).toBe(true);
    r = advanceSpawner(state, waves, 500);
    expect(r.spawned).toEqual([]);
    expect(r.state).toBe(state);
  });

  it('large dt matches many small steps (same total spawns)', () => {
    let a = createSpawnerState();
    const big = advanceSpawner(a, waves, 5000);
    a = big.state;
    let b = createSpawnerState();
    const small: string[] = [];
    for (let i = 0; i < 500; i++) {
      const r = advanceSpawner(b, waves, 10);
      b = r.state;
      for (const e of r.spawned) small.push(e.kind);
    }
    expect(big.spawned.map((e) => e.kind)).toEqual(small);
    expect(a.done).toBe(true);
    expect(b.done).toBe(true);
    expect(a.elapsedMs).toBeCloseTo(b.elapsedMs);
  });

  it('empty wave list marks done', () => {
    const r = advanceSpawner(createSpawnerState(), [], 16);
    expect(r.state.done).toBe(true);
    expect(r.spawned).toEqual([]);
  });

  it('wave with zero entries still advances', () => {
    const w: SpawnWave[] = [{ entries: [] }, { entries: [{ atMs: 0, kind: 'x' }] }];
    const r = advanceSpawner(createSpawnerState(), w, 50);
    expect(r.spawned.map((e) => e.kind)).toEqual(['x']);
    expect(r.state.done).toBe(true);
  });

  it('weightedPick is deterministic and respects zero weights', () => {
    const rng1 = new Rng(42);
    const rng2 = new Rng(42);
    const items = [
      { value: 'common', weight: 8 },
      { value: 'rare', weight: 2 },
      { value: 'never', weight: 0 },
    ];
    const picks1 = Array.from({ length: 30 }, () => weightedPick(rng1, items));
    const picks2 = Array.from({ length: 30 }, () => weightedPick(rng2, items));
    expect(picks1).toEqual(picks2);
    expect(picks1).not.toContain('never');
    expect(weightedPick(rng1, [{ value: 'a', weight: 0 }])).toBeUndefined();
  });
});

describe('InputBuffer / AxisInput / HitStop', () => {
  it('consumes only fresh inputs and keeps latest', () => {
    const buf = new InputBuffer<string>(2);
    buf.push('old', 0);
    buf.push('a', 100);
    buf.push('b', 150);
    expect(buf.size).toBe(2);
    expect(buf.latest()).toEqual({ value: 'b', at: 150 });
    expect(buf.consume(300, 180)).toEqual({ value: 'b', at: 150 });
    expect(buf.size).toBe(0);
    buf.push('c', 1000);
    expect(buf.consume(1300, 180)).toBeUndefined();
    expect(buf.size).toBe(0);
  });

  it('axis input normalizes diagonals and clears', () => {
    const axis = new AxisInput();
    expect(axis.vector()).toEqual({ x: 0, y: 0 });
    axis.set('ArrowRight', true);
    expect(axis.vector()).toEqual({ x: 1, y: 0 });
    axis.set('ArrowUp', true);
    const v = axis.vector();
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(v.x).toBeCloseTo(Math.SQRT1_2);
    expect(v.y).toBeCloseTo(-Math.SQRT1_2);
    axis.set('KeyD', true);
    expect(axis.vector().x).toBeCloseTo(Math.SQRT1_2);
    axis.clear();
    expect(axis.vector()).toEqual({ x: 0, y: 0 });
  });

  it('hit-stop scales time for its duration then restores full speed', () => {
    const stop = new HitStop();
    expect(stop.step(16)).toBe(16);
    stop.trigger(100, 0.1);
    expect(stop.active).toBe(true);
    expect(stop.step(50)).toBeCloseTo(5);
    expect(stop.remaining).toBe(50);
    expect(stop.step(50)).toBeCloseTo(5);
    expect(stop.active).toBe(false);
    expect(stop.step(16)).toBe(16);
  });

  it('hit-stop handles crossing frames and longer re-triggers', () => {
    const stop = new HitStop();
    stop.trigger(100, 0.2);
    stop.trigger(40, 0.5); // shorter: ignored
    expect(stop.remaining).toBe(100);
    expect(stop.step(120)).toBeCloseTo(20 + 20); // 100*0.2 + 20 full
    expect(stop.active).toBe(false);
    stop.trigger(60, 0.1);
    stop.trigger(120, 0.05); // longer: replaces
    expect(stop.remaining).toBe(120);
    expect(stop.step(120)).toBeCloseTo(6);
    stop.trigger(50);
    stop.reset();
    expect(stop.active).toBe(false);
    expect(stop.step(10)).toBe(10);
  });
});