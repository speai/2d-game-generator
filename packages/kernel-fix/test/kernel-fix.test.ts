import { describe, expect, it } from 'vitest';
import {
  FIX_DIFFICULTIES,
  FIX_SCENES,
  FIX_TOOLS,
  FIX_WRONG_PENALTY_MS,
  FIX_WRONG_POINTS,
  createStateFix,
  dispatchFix,
  fixHoldRatio,
  fixRemainingSpots,
  fixToolLabel,
  normalizeConfigFix,
  tickFix,
  type FixEvent,
  type StateFix,
} from '../src/index';

function selectTool(state: StateFix, tool: StateFix['selectedTool']): StateFix {
  if (!tool || state.selectedTool === tool) return state;
  return dispatchFix(state, { type: 'select', tool }).state;
}

function repair(state: StateFix, spotId: string): { state: StateFix; events: FixEvent[] } {
  const spot = state.spots.find((sp) => sp.id === spotId);
  if (!spot) throw new Error(`missing spot ${spotId}`);
  let cur = selectTool(state, spot.tool);
  const start = dispatchFix(cur, { type: 'holdStart', spot: spotId });
  expect(start.events[0]).toMatchObject({ type: 'holdStart', spot: spotId, tool: spot.tool });
  cur = start.state;
  const res = tickFix(cur, cur.holdTargetMs);
  return { state: res.state, events: [...start.events, ...res.events] };
}

describe('kernel-fix scenes and config', () => {
  it('normalizes config with sink / normal defaults', () => {
    expect(normalizeConfigFix(undefined)).toEqual({ scene: 'sink', difficulty: 'normal' });
    expect(normalizeConfigFix({ scene: 'shelf', difficulty: 'hard' })).toEqual({ scene: 'shelf', difficulty: 'hard' });
    expect(normalizeConfigFix({ scene: 'attic', difficulty: 'turbo' })).toEqual({ scene: 'sink', difficulty: 'normal' });
  });

  it('defines three tools and nine unique spots per scene, three per tool', () => {
    expect(FIX_TOOLS.map((t) => t.id)).toEqual(['cloth', 'screwdriver', 'wrench']);
    expect(fixToolLabel('cloth')).toBe('抹布');
    expect(fixToolLabel('screwdriver')).toBe('螺丝刀');
    expect(fixToolLabel('wrench')).toBe('扳手');
    for (const scene of Object.values(FIX_SCENES)) {
      expect(scene.spots).toHaveLength(9);
      const ids = new Set(scene.spots.map((sp) => sp.id));
      expect(ids.size).toBe(9);
      for (const tool of FIX_TOOLS) {
        expect(scene.spots.filter((sp) => sp.tool === tool.id)).toHaveLength(3);
      }
      for (const sp of scene.spots) {
        expect(sp.label.length).toBeGreaterThan(0);
        expect(sp.x).toBeGreaterThanOrEqual(0);
        expect(sp.x).toBeLessThanOrEqual(100);
        expect(sp.y).toBeGreaterThanOrEqual(0);
        expect(sp.y).toBeLessThanOrEqual(100);
      }
    }
  });

  it('creates fresh spots with difficulty hold target and full timer', () => {
    const s = createStateFix(5, { scene: 'window', difficulty: 'hard' });
    expect(s.spots).toHaveLength(9);
    expect(s.spots.every((sp) => !sp.done)).toBe(true);
    expect(s.holdTargetMs).toBe(FIX_DIFFICULTIES.hard.holdMs);
    expect(s.remainingMs).toBe(FIX_DIFFICULTIES.hard.seconds * 1000);
    expect(s.selectedTool).toBeNull();
    expect(fixRemainingSpots(s)).toBe(9);
    expect(fixHoldRatio(s)).toBe(0);
  });
});

describe('kernel-fix tool selection and wrong tool penalties', () => {
  it('toggles the selected tool and ignores unknown tool ids', () => {
    const s0 = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    const a = dispatchFix(s0, { type: 'select', tool: 'cloth' });
    expect(a.state.selectedTool).toBe('cloth');
    expect(a.events).toEqual([{ type: 'select', tool: 'cloth' }]);
    const b = dispatchFix(a.state, { type: 'select', tool: 'cloth' });
    expect(b.state.selectedTool).toBeNull();
    const c = dispatchFix(b.state, { type: 'select', tool: 'hammer' });
    expect(c.state.selectedTool).toBeNull();
    expect(c.events).toHaveLength(0);
  });

  it('asks for a tool when holding a spot without one selected', () => {
    const s0 = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    const res = dispatchFix(s0, { type: 'holdStart', spot: 'sink-1' });
    expect(res.events).toEqual([{ type: 'needTool' }]);
    expect(res.state.activeSpotId).toBeNull();
  });

  it('penalizes using the wrong tool and keeps the spot unfixed', () => {
    const s0 = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    const picked = dispatchFix(s0, { type: 'select', tool: 'wrench' }).state;
    const res = dispatchFix(picked, { type: 'holdStart', spot: 'sink-1' });
    expect(res.events).toEqual([
      {
        type: 'wrong',
        spot: 'sink-1',
        tool: 'wrench',
        expected: 'cloth',
        mistakes: 1,
        penaltyMs: FIX_WRONG_PENALTY_MS,
        score: 0,
      },
    ]);
    expect(res.state.mistakes).toBe(1);
    expect(res.state.combo).toBe(0);
    expect(res.state.remainingMs).toBe(s0.remainingMs - FIX_WRONG_PENALTY_MS);
    expect(res.state.spots[0]?.done).toBe(false);
    expect(res.state.activeSpotId).toBeNull();
    expect(res.state.last).toMatchObject({ spot: 'sink-1', tool: 'wrench', correct: false, points: 0 });
  });

  it('subtracts wrong-tool points from an existing score and resets the streak', () => {
    let s = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    s = repair(s, 'sink-1').state; // 100, combo 1
    s = repair(s, 'sink-2').state; // +120, combo 2, total 220
    expect(s.score).toBe(220);
    expect(s.combo).toBe(2);
    // sink-4 needs cloth; select wrench and try.
    s = selectTool(s, 'wrench');
    const wrong = dispatchFix(s, { type: 'holdStart', spot: 'sink-4' });
    expect(wrong.state.score).toBe(220 - FIX_WRONG_POINTS);
    expect(wrong.state.combo).toBe(0);
    expect(wrong.state.mistakes).toBe(1);
    const next = repair(wrong.state, 'sink-4');
    expect(next.events.find((e) => e.type === 'fixed')).toMatchObject({ spot: 'sink-4', points: 100, combo: 1 });
  });
});

describe('kernel-fix hold lifecycle', () => {
  it('fills the hold meter over positive frames and completes the spot at the target', () => {
    let s = createStateFix(1, { scene: 'sink', difficulty: 'easy' });
    s = dispatchFix(s, { type: 'select', tool: 'cloth' }).state;
    const started = dispatchFix(s, { type: 'holdStart', spot: 'sink-1' });
    expect(started.events).toEqual([{ type: 'holdStart', spot: 'sink-1', tool: 'cloth' }]);
    const part = tickFix(started.state, 260);
    expect(part.events).toHaveLength(0);
    expect(part.state.holdElapsedMs).toBe(260);
    expect(fixHoldRatio(part.state)).toBe(0.5);
    const done = tickFix(part.state, 260);
    const fixed = done.events.find((e) => e.type === 'fixed');
    expect(fixed).toMatchObject({
      type: 'fixed',
      spot: 'sink-1',
      tool: 'cloth',
      label: '镜面水渍',
      points: 100,
      combo: 1,
      score: 100,
      fixed: 1,
      remainingSpots: 8,
    });
    expect(done.state.spots.find((sp) => sp.id === 'sink-1')?.done).toBe(true);
    expect(done.state.activeSpotId).toBeNull();
    expect(done.state.holdElapsedMs).toBe(0);
    expect(done.state.fixed).toBe(1);
    expect(fixRemainingSpots(done.state)).toBe(8);
  });

  it('resets partial progress when the pointer releases early and pauses while idle', () => {
    let s = createStateFix(1, { scene: 'sink', difficulty: 'easy' });
    s = dispatchFix(s, { type: 'select', tool: 'cloth' }).state;
    s = dispatchFix(s, { type: 'holdStart', spot: 'sink-1' }).state;
    s = tickFix(s, 300).state;
    expect(fixHoldRatio(s)).toBeCloseTo(300 / 520, 5);
    const released = dispatchFix(s, { type: 'holdEnd' });
    expect(released.events).toEqual([{ type: 'holdEnd', spot: 'sink-1' }]);
    expect(released.state.activeSpotId).toBeNull();
    expect(released.state.holdElapsedMs).toBe(0);
    const idle = tickFix(released.state, 400);
    expect(idle.events).toHaveLength(0);
    expect(idle.state.fixed).toBe(0);
    const again = dispatchFix(idle.state, { type: 'holdStart', spot: 'sink-1' });
    const almost = tickFix(again.state, 519);
    expect(almost.events).toHaveLength(0);
    const final = tickFix(almost.state, 1);
    expect(final.events[0]?.type).toBe('fixed');
  });

  it('ignores already fixed spots and stray holdEnd calls', () => {
    let s = createStateFix(1, { scene: 'sink', difficulty: 'easy' });
    s = repair(s, 'sink-1').state;
    const selected = selectTool(s, 'cloth');
    const again = dispatchFix(selected, { type: 'holdStart', spot: 'sink-1' });
    expect(again.events).toHaveLength(0);
    expect(again.state.activeSpotId).toBeNull();
    const stray = dispatchFix(s, { type: 'holdEnd' });
    expect(stray.events).toHaveLength(0);
    const unknown = dispatchFix(s, { type: 'holdStart', spot: 'nope' });
    expect(unknown.events).toHaveLength(0);
  });
});

describe('kernel-fix full clear, timeout and guards', () => {
  it('clears the easy scene with growing streak bonuses capped at 80', () => {
    let s = createStateFix(11, { scene: 'sink', difficulty: 'easy' });
    const all: FixEvent[] = [];
    for (const spot of s.spots) {
      const res = repair(s, spot.id);
      all.push(...res.events);
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.fixed).toBe(9);
    expect(s.score).toBe(1420);
    expect(s.bestCombo).toBe(9);
    expect(all.filter((e) => e.type === 'done')).toHaveLength(1);
    expect(all.filter((e) => e.type === 'fixed').map((e) => e.points)).toEqual([100, 120, 140, 160, 180, 180, 180, 180, 180]);
    const done = all.find((e) => e.type === 'done');
    expect(done).toMatchObject({ type: 'done', cleared: true, score: 1420, fixed: 9, totalSpots: 9, mistakes: 0, bestCombo: 9 });
    // Done state ignores further input.
    const after = dispatchFix(s, { type: 'select', tool: 'cloth' });
    expect(after.events).toHaveLength(0);
    expect(tickFix(s, 100).events).toHaveLength(0);
  });

  it('times out as not cleared and clears the active hold', () => {
    let s = createStateFix(1, { scene: 'shelf', difficulty: 'hard' });
    s = dispatchFix(s, { type: 'select', tool: 'cloth' }).state;
    s = dispatchFix(s, { type: 'holdStart', spot: 'shelf-1' }).state;
    const res = tickFix(s, 999_999);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.fixed).toBe(0);
    expect(res.state.activeSpotId).toBeNull();
    expect(res.state.holdElapsedMs).toBe(0);
    expect(res.state.remainingMs).toBe(0);
    expect(res.events).toEqual([
      {
        type: 'done',
        cleared: false,
        score: 0,
        fixed: 0,
        totalSpots: 9,
        mistakes: 0,
        bestCombo: 0,
        elapsedMs: 999_999,
        remainingMs: 0,
      },
    ]);
  });

  it('a wrong tool that empties the clock finishes the run', () => {
    let s = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    s.remainingMs = 1200;
    s = dispatchFix(s, { type: 'select', tool: 'wrench' }).state;
    const res = dispatchFix(s, { type: 'holdStart', spot: 'sink-1' });
    expect(res.events.map((e) => e.type)).toEqual(['wrong', 'done']);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
  });

  it('ignores zero / negative deltas and non-finite deltas', () => {
    const s0 = createStateFix(1, { scene: 'sink', difficulty: 'normal' });
    expect(tickFix(s0, 0)).toEqual({ state: s0, events: [] });
    expect(tickFix(s0, -5)).toEqual({ state: s0, events: [] });
    expect(tickFix(s0, Number.NaN)).toEqual({ state: s0, events: [] });
  });
});