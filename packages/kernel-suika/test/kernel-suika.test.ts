import { describe, expect, it } from 'vitest';
import {
  DEATH_Y,
  DROP_Y,
  FLOOR_Y,
  FRUIT_EMOJI,
  FRUIT_NAMES,
  FRUIT_RADII,
  MAX_LEVEL,
  WALL_L,
  WALL_R,
  clampDropX,
  fruitRadius,
  kernelSuika,
  mergePoints,
  normalizeConfigSuika,
  type EventSuika,
  type StateSuika,
  type SuikaFruit,
} from '../src';

function run(state: StateSuika, ms: number, dt = 1000 / 60) {
  let s = state;
  const events: EventSuika[] = [];
  let t = 0;
  while (t < ms - 1e-9) {
    const step = Math.min(dt, ms - t);
    const r = kernelSuika.tick!(s, step);
    s = r.state;
    events.push(...r.events);
    t += step;
  }
  return { state: s, events: [...events] };
}

function fruit(id: number, level: number, x: number, y: number, extra: Partial<SuikaFruit> = {}): SuikaFruit {
  return { id, level, x, y, vx: 0, vy: 0, r: fruitRadius(level), ...extra };
}

function ready(s: StateSuika, patch: Partial<StateSuika> = {}): StateSuika {
  return { ...s, spawnMs: 0, ...patch };
}

describe('kernel-suika', () => {
  it('creates a deterministic initial state with valid current/next fruit', () => {
    const a = kernelSuika.createInitialState(42, {});
    const b = kernelSuika.createInitialState(42, {});
    expect(a).toEqual(b);
    expect(kernelSuika.checksum(a)).toBe(kernelSuika.checksum(b));
    expect(a.status).toBe('playing');
    expect(a.current.level).toBeGreaterThanOrEqual(1);
    expect(a.current.level).toBeLessThanOrEqual(4);
    expect(a.nextLevel).toBeGreaterThanOrEqual(1);
    expect(a.nextLevel).toBeLessThanOrEqual(4);
    expect(a.current.x).toBe(180);
    expect(a.fruits).toHaveLength(0);
    expect(a.spawnMs).toBe(0);
    expect(kernelSuika.mode).toBe('real-time');
  });

  it('normalizes config and exposes fruit tables', () => {
    expect(normalizeConfigSuika()).toEqual({ pace: 'normal', guide: true, cooldownMs: 380, dangerMs: 2000 });
    expect(normalizeConfigSuika({ pace: 'relaxed', guide: false })).toEqual({
      pace: 'relaxed',
      guide: false,
      cooldownMs: 520,
      dangerMs: 3000,
    });
    expect(normalizeConfigSuika({ pace: 'brisk' }).dangerMs).toBe(1500);
    expect(FRUIT_RADII).toHaveLength(MAX_LEVEL + 1);
    expect(FRUIT_NAMES).toHaveLength(MAX_LEVEL + 1);
    expect(FRUIT_EMOJI).toHaveLength(MAX_LEVEL + 1);
    for (let i = 1; i < MAX_LEVEL; i++) {
      expect(FRUIT_RADII[i + 1]).toBeGreaterThan(FRUIT_RADII[i] as number);
    }
    expect(fruitRadius(MAX_LEVEL) * 2).toBeLessThan(WALL_R - WALL_L);
    expect(fruitRadius(99)).toBe(FRUIT_RADII[MAX_LEVEL]);
    expect(mergePoints(1)).toBe(3);
    expect(mergePoints(2)).toBe(6);
    expect(mergePoints(MAX_LEVEL)).toBe(1200);
  });

  it('clamps the aiming fruit inside the jar walls and rejects NaN', () => {
    const s0 = ready(kernelSuika.createInitialState(1, {}), { current: { level: 4, x: 180 } });
    const left = kernelSuika.dispatch(s0, { type: 'move', x: -500 });
    expect(left.events).toEqual([{ type: 'move', x: WALL_L + fruitRadius(4) }]);
    expect(left.state.current.x).toBe(WALL_L + fruitRadius(4));
    const right = kernelSuika.dispatch(s0, { type: 'move', x: 9999 });
    expect(right.state.current.x).toBe(WALL_R - fruitRadius(4));
    const mid = kernelSuika.dispatch(s0, { type: 'move', x: 123 });
    expect(mid.state.current.x).toBe(123);
    const bad = kernelSuika.dispatch(s0, { type: 'move', x: Number.NaN });
    expect(bad.events).toEqual([{ type: 'invalid', reason: 'range' }]);
    expect(bad.state).toBe(s0);
    expect(clampDropX(0, 1)).toBe(WALL_L + 14);
  });

  it('drops the current fruit, spawns the queued next fruit and enforces cooldown', () => {
    const s0 = ready(kernelSuika.createInitialState(9, {}), { current: { level: 3, x: 100 }, nextLevel: 2 });
    const res = kernelSuika.dispatch(s0, { type: 'drop' });
    expect(res.events[0]).toEqual({ type: 'drop', level: 3, x: 100 });
    const spawnEv = res.events[1] as { type: 'spawn'; level: number; nextLevel: number };
    expect(spawnEv.type).toBe('spawn');
    expect(spawnEv.level).toBe(2);
    expect(res.state.fruits).toHaveLength(1);
    const dropped = res.state.fruits[0] as SuikaFruit;
    expect(dropped.level).toBe(3);
    expect(dropped.y).toBe(DROP_Y);
    expect(dropped.r).toBe(fruitRadius(3));
    expect(res.state.current.level).toBe(2);
    expect(res.state.spawnMs).toBe(380);
    expect(res.state.nextLevel).toBeGreaterThanOrEqual(1);
    expect(res.state.nextLevel).toBeLessThanOrEqual(4);

    const again = kernelSuika.dispatch(res.state, { type: 'drop' });
    expect(again.events).toEqual([{ type: 'invalid', reason: 'cooldown' }]);
    expect(again.state).toBe(res.state);

    const mid = run(res.state, 200).state;
    expect(mid.spawnMs).toBeCloseTo(180, 5);
    expect(kernelSuika.dispatch(mid, { type: 'drop' }).events[0]?.type).toBe('invalid');

    const done = run(mid, 200).state;
    expect(done.spawnMs).toBe(0);
    expect(kernelSuika.dispatch(done, { type: 'drop' }).events[0]?.type).toBe('drop');
  });

  it('falls under gravity and comes to rest on the floor without leaving the jar', () => {
    const s0 = ready(kernelSuika.createInitialState(5, {}), { current: { level: 2, x: 180 }, nextLevel: 1 });
    const dropped = kernelSuika.dispatch(s0, { type: 'drop' }).state;
    const { state } = run(dropped, 2200);
    expect(state.fruits).toHaveLength(1);
    const f = state.fruits[0] as SuikaFruit;
    expect(f.level).toBe(2);
    expect(f.y).toBeGreaterThanOrEqual(FLOOR_Y - f.r - 0.5);
    expect(f.y).toBeLessThanOrEqual(FLOOR_Y - f.r + 2);
    expect(Math.abs(f.vy)).toBeLessThan(25);
    expect(f.x - f.r).toBeGreaterThanOrEqual(WALL_L - 0.5);
    expect(f.x + f.r).toBeLessThanOrEqual(WALL_R + 0.5);
    expect(state.overMs).toBe(0);
    expect(state.status).toBe('playing');
  });

  it('merges two identical fruits into the next level and awards points', () => {
    const base = kernelSuika.createInitialState(3, {});
    const s0 = ready(base, {
      fruits: [fruit(1, 1, 180, FLOOR_Y - 14)],
      current: { level: 1, x: 180 },
      nextLevel: 1,
      nextId: 2,
    });
    const dropped = kernelSuika.dispatch(s0, { type: 'drop' }).state;
    const { state, events } = run(dropped, 1500);
    const merges = events.filter((e) => e.type === 'merge');
    expect(merges.length).toBeGreaterThanOrEqual(1);
    const first = merges[0] as { type: 'merge'; level: number; newLevel: number; gained: number; score: number };
    expect(first.level).toBe(1);
    expect(first.newLevel).toBe(2);
    expect(first.gained).toBe(3);
    expect(state.score).toBeGreaterThanOrEqual(3);
    expect(state.merges).toBeGreaterThanOrEqual(1);
    expect(state.bestLevel).toBe(2);
    // Eventually only a level-2 fruit remains from the two cherries.
    const levels = state.fruits.map((f) => f.level);
    expect(levels).toContain(2);
    expect(levels).not.toContain(1);
    expect(state.fruits.every((f) => f.y + f.r <= FLOOR_Y + 1)).toBe(true);
  });

  it('chains merges within the same tick', () => {
    const s0 = ready(kernelSuika.createInitialState(4, {}), {
      fruits: [fruit(1, 1, 166, 590), fruit(2, 1, 192, 590), fruit(3, 2, 180, 560)],
      nextLevel: 1,
    });
    const { state, events } = kernelSuika.tick!(s0, 10);
    const merges = events.filter((e) => e.type === 'merge') as Array<{ level: number; newLevel: number; gained: number; score: number }>;
    expect(merges.length).toBe(2);
    expect(merges[0]!.level).toBe(1);
    expect(merges[0]!.newLevel).toBe(2);
    expect(merges[1]!.level).toBe(2);
    expect(merges[1]!.newLevel).toBe(3);
    expect(merges[1]!.gained).toBe(6);
    expect(state.score).toBe(9);
    expect(state.merges).toBe(2);
    expect(state.bestLevel).toBe(3);
    expect(state.fruits.some((f) => f.level === 3)).toBe(true);
  });

  it('pops two max-level fruits and awards the jackpot', () => {
    const s0 = ready(kernelSuika.createInitialState(6, {}), {
      fruits: [fruit(1, MAX_LEVEL, 140, 500), fruit(2, MAX_LEVEL, 220, 500)],
    });
    const { state, events } = kernelSuika.tick!(s0, 10);
    const merge = events.find((e) => e.type === 'merge') as { level: number; newLevel: number; gained: number; score: number };
    expect(merge.level).toBe(MAX_LEVEL);
    expect(merge.newLevel).toBe(0);
    expect(merge.gained).toBe(1200);
    expect(state.score).toBe(1200);
    expect(state.fruits).toHaveLength(0);
  });

  it('never pushes fruits through walls or floor during a busy drop session', () => {
    let s = kernelSuika.createInitialState(77, {});
    const xs = [70, 290, 120, 240, 180, 60, 300, 150, 210, 90];
    for (let i = 0; i < xs.length; i++) {
      s = kernelSuika.dispatch(s, { type: 'move', x: xs[i] as number }).state;
      const res = kernelSuika.dispatch(s, { type: 'drop' });
      expect(res.events[0]?.type).toBe('drop');
      s = res.state;
      s = run(s, 650).state;
      expect(s.status).toBe('playing');
      for (const f of s.fruits) {
        expect(Number.isFinite(f.x) && Number.isFinite(f.y)).toBe(true);
        expect(f.x - f.r).toBeGreaterThanOrEqual(WALL_L - 1.5);
        expect(f.x + f.r).toBeLessThanOrEqual(WALL_R + 1.5);
        expect(f.y + f.r).toBeLessThanOrEqual(FLOOR_Y + 1.5);
      }
    }
    // Run a final settle pass; bodies should be calm and not deeply overlapping.
    s = run(s, 1500).state;
    for (let i = 0; i < s.fruits.length; i++) {
      const a = s.fruits[i] as SuikaFruit;
      expect(Math.abs(a.vx) + Math.abs(a.vy)).toBeLessThan(120);
      for (let j = i + 1; j < s.fruits.length; j++) {
        const b = s.fruits[j] as SuikaFruit;
        if (a.level === b.level) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        expect(dist).toBeGreaterThanOrEqual(a.r + b.r - 3);
      }
    }
  });

  it('accumulates overflow time and loses when fruit stays above the death line', () => {
    const base = ready(kernelSuika.createInitialState(8, {}), {
      fruits: [fruit(1, 9, 180, DEATH_Y + 20)],
      overMs: base0().dangerMs - 60,
    });
    function base0(): StateSuika {
      return kernelSuika.createInitialState(8, {});
    }
    const res = run(base, 100);
    expect(res.state.status).toBe('lost');
    expect(res.state.overMs).toBe(base0().dangerMs);
    expect(res.events.some((e) => e.type === 'lose')).toBe(true);
    const after = kernelSuika.dispatch(res.state, { type: 'drop' });
    expect(after.events).toEqual([{ type: 'invalid', reason: 'finished' }]);
    expect(kernelSuika.isTerminal(res.state)).toBe(true);
    expect(kernelSuika.score(res.state)).toBe(res.state.score);
  });

  it('resets overflow time once fruits drop below the death line', () => {
    const base = ready(kernelSuika.createInitialState(12, {}), { overMs: 600 });
    // A fruit resting on the floor is far below DEATH_Y.
    const s = { ...base, fruits: [fruit(1, 1, 180, FLOOR_Y - 14)] };
    const res = kernelSuika.tick!(s, 30);
    expect(res.state.overMs).toBe(0);
    expect(res.state.status).toBe('playing');
  });

  it('ignores invalid tick deltas', () => {
    const s = kernelSuika.createInitialState(2, {});
    for (const dt of [0, -16, Number.NaN, Number.POSITIVE_INFINITY]) {
      const res = kernelSuika.tick!(s, dt);
      expect(res.state).toBe(s);
      expect(res.events).toEqual([]);
    }
    // Terminal states never tick again.
    const dead: StateSuika = { ...s, status: 'lost' };
    expect(kernelSuika.tick!(dead, 16).state).toBe(dead);
  });

  it('replays deterministically for identical seeds and inputs', () => {
    function script(): StateSuika {
      let s = kernelSuika.createInitialState(555, {});
      for (let i = 0; i < 8; i++) {
        s = kernelSuika.dispatch(s, { type: 'move', x: 80 + i * 28 }).state;
        s = kernelSuika.dispatch(s, { type: 'drop' }).state;
        s = run(s, 520).state;
      }
      return run(s, 800).state;
    }
    const a = script();
    const b = script();
    expect(kernelSuika.checksum(a)).toBe(kernelSuika.checksum(b));
    expect(a.fruits.map((f) => [f.id, f.level])).toEqual(b.fruits.map((f) => [f.id, f.level]));
    expect(a.score).toBe(b.score);
  });
});