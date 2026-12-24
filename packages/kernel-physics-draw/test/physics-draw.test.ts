import { describe, expect, it } from 'vitest';
import {
  DRAW_INK_R,
  DRAW_LEVEL_TIME_MS,
  DRAW_LEVELS,
  DRAW_MIN_STROKE,
  DRAW_PACKS,
  createStatePhysicsDraw,
  dispatchPhysicsDraw,
  normalizeConfigPhysicsDraw,
  physicsDrawLevel,
  physicsDrawSignature,
  physicsDrawSolution,
  physicsDrawSummary,
  type DrawInkMode,
  type DrawPack,
  type StatePhysicsDraw,
} from '../src/index';

function playLevel(state: StatePhysicsDraw, points: readonly { x: number; y: number }[]): { state: StatePhysicsDraw; cleared: boolean; types: string[] } {
  let s = state;
  const types: string[] = [];
  let r = dispatchPhysicsDraw(s, { type: 'draw', points });
  s = r.state;
  types.push(...r.events.map((e) => e.type));
  r = dispatchPhysicsDraw(s, { type: 'launch' });
  s = r.state;
  types.push(...r.events.map((e) => e.type));
  for (let t = 0; t < 120 && s.phase === 'running'; t += 1) {
    r = dispatchPhysicsDraw(s, { type: 'tick', ms: 100 });
    s = r.state;
    types.push(...r.events.map((e) => e.type));
    if (r.events.some((e) => e.type === 'clear' || e.type === 'fail')) break;
  }
  return { state: s, cleared: s.phase === 'level-clear', types };
}

describe('@games/kernel-physics-draw', () => {
  it('normalizes config, defines three packs and exposes reference solutions within par', () => {
    expect(normalizeConfigPhysicsDraw({ pack: 'neon', ink: 'tight' })).toEqual({ pack: 'neon', ink: 'tight' });
    expect(normalizeConfigPhysicsDraw({ pack: 'nope', ink: 'x' })).toEqual({ pack: 'doodle', ink: 'normal' });
    expect(Object.keys(DRAW_PACKS)).toEqual(['doodle', 'blueprint', 'neon']);
    for (const pack of Object.keys(DRAW_LEVELS) as DrawPack[]) {
      expect(DRAW_LEVELS[pack].length).toBe(3);
      for (let i = 0; i < 3; i += 1) {
        const def = physicsDrawLevel(pack, i);
        expect(def.goal.x1).toBeLessThan(def.goal.x2);
        expect(def.par).toBeGreaterThan(0);
        expect(def.budgetTight).toBeGreaterThan(def.par);
        expect(def.budgetNormal).toBeGreaterThan(def.budgetTight);
        const sol = physicsDrawSolution(pack, i);
        expect(sol.length).toBeGreaterThanOrEqual(2);
        expect(sol.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      }
    }
    const s = createStatePhysicsDraw(3, { pack: 'blueprint', ink: 'tight' });
    expect(physicsDrawSignature(s)).toBe('blueprint:tight');
  });

  it('trims strokes to the ink budget, rejects tiny strokes and supports erase', () => {
    let s = createStatePhysicsDraw(3, { pack: 'doodle', ink: 'normal' });
    const budget = s.inkBudget;
    const huge = [{ x: 20, y: 40 }, { x: 340, y: 40 }, { x: 340, y: 480 }, { x: 20, y: 480 }];
    let r = dispatchPhysicsDraw(s, { type: 'draw', points: huge });
    s = r.state;
    expect(r.events.some((e) => e.type === 'draw')).toBe(true);
    expect(s.inkUsed).toBeLessThanOrEqual(budget + 1e-6);
    expect(s.inkUsed).toBeCloseTo(budget, 4);
    expect(s.stroke.length).toBeGreaterThanOrEqual(2);
    expect(s.stroke.every((p) => p.x >= 14 && p.x <= 346 && p.y >= 14 && p.y <= 500)).toBe(true);
    r = dispatchPhysicsDraw(s, { type: 'erase' });
    s = r.state;
    expect(s.stroke).toEqual([]);
    expect(s.inkUsed).toBe(0);
    const tiny = dispatchPhysicsDraw(s, { type: 'draw', points: [{ x: 100, y: 100 }, { x: 103, y: 100 }] });
    expect(tiny.state.stroke).toEqual([]);
    expect(tiny.events.some((e) => e.type === 'invalid')).toBe(true);
    expect(DRAW_MIN_STROKE).toBeGreaterThan(10);
    expect(DRAW_INK_R).toBeGreaterThan(0);
  });

  it('clears all nine levels with the reference solution and awards three stars in both ink modes', () => {
    let clears = 0;
    for (const pack of ['doodle', 'blueprint', 'neon'] as DrawPack[]) {
      for (const ink of ['normal', 'tight'] as DrawInkMode[]) {
        let s = createStatePhysicsDraw(11, { pack, ink });
        for (let li = 0; li < 3; li += 1) {
          expect(s.levelIndex).toBe(li);
          const out = playLevel(s, physicsDrawSolution(pack, li));
          expect(out.cleared, `${pack}/${ink}/level${li + 1} events=${out.types.join(',')}`).toBe(true);
          expect(out.state.levelStars).toBe(3);
          expect(out.state.inkUsed).toBeLessThanOrEqual(out.state.par + 1e-6);
          s = out.state;
          clears += 1;
          const next = dispatchPhysicsDraw(s, { type: 'next' });
          s = next.state;
        }
        expect(s.phase).toBe('done');
        expect(s.endedReason).toBe('all-clear');
        const summary = physicsDrawSummary(s);
        expect(summary.cleared).toBe(true);
        expect(summary.stars).toBe(9);
        expect(summary.levelsCleared).toBe(3);
        expect(summary.score).toBeGreaterThan(0);
      }
    }
    expect(clears).toBe(18);
  });

  it('clears neon-1 with a densely sampled finger stroke just like the two-point reference ramp', () => {
    let s = createStatePhysicsDraw(3, { pack: 'neon', ink: 'tight' });
    const a = { x: 24, y: 310 };
    const b = { x: 220, y: 380 };
    const dense: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= 40; i += 1) dense.push({ x: a.x + ((b.x - a.x) * i) / 40, y: a.y + ((b.y - a.y) * i) / 40 });
    const out = playLevel(s, dense);
    expect(out.cleared, `events=${out.types.join(',')}`).toBe(true);
    expect(out.state.levelStars).toBe(3);
    expect(out.state.inkUsed).toBeCloseTo(208.1, 1);
  });

  it('fails cleanly when a launched ball never reaches the cup and handles retry/next/phase guards', () => {
    let s = createStatePhysicsDraw(5, { pack: 'doodle', ink: 'normal' });
    let r = dispatchPhysicsDraw(s, { type: 'tick', ms: 0 });
    expect(r.events.some((e) => e.type === 'invalid')).toBe(true);
    expect(dispatchPhysicsDraw(s, { type: 'tick', ms: 16 }).events).toEqual([]);
    r = dispatchPhysicsDraw(s, { type: 'next' });
    expect(r.events.some((e) => e.type === 'invalid')).toBe(true);
    r = dispatchPhysicsDraw(s, { type: 'draw', points: [{ x: 20, y: 20 }, { x: 36, y: 20 }] });
    s = r.state;
    r = dispatchPhysicsDraw(s, { type: 'launch' });
    s = r.state;
    expect(s.phase).toBe('running');
    let failed = false;
    for (let i = 0; i < 120 && s.phase === 'running'; i += 1) {
      r = dispatchPhysicsDraw(s, { type: 'tick', ms: 100 });
      s = r.state;
      if (r.events.some((e) => e.type === 'fail')) failed = true;
    }
    expect(failed).toBe(true);
    expect(s.phase).toBe('failed');
    expect(s.hearts).toBe(2);
    r = dispatchPhysicsDraw(s, { type: 'next' });
    expect(r.events.some((e) => e.type === 'invalid')).toBe(true);
    r = dispatchPhysicsDraw(s, { type: 'retry' });
    s = r.state;
    expect(s.phase).toBe('drawing');
    expect(s.stroke).toEqual([]);
    expect(DRAW_LEVEL_TIME_MS).toBe(10000);
  });
});