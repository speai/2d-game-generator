import { describe, expect, it } from 'vitest';
import {
  PIN_LEVELS,
  PIN_PACKS,
  createStatePhysicsPin,
  dispatchPhysicsPin,
  normalizeConfigPhysicsPin,
  parForLevel,
  pinLevelDef,
  pinSolutionIds,
  pinSummary,
  type PinPack,
  type PinResult,
  type PinSlots,
  type StatePhysicsPin,
} from '../src/index';

function runUntilSettled(state: StatePhysicsPin, maxMs = 8000): { state: StatePhysicsPin; types: string[] } {
  let s = state;
  const types: string[] = [];
  for (let t = 0; t < maxMs && s.phase === 'playing'; t += 100) {
    const r: PinResult = dispatchPhysicsPin(s, { type: 'tick', ms: 100 });
    s = r.state;
    types.push(...r.events.map((e) => e.type));
    if (r.events.some((e) => e.type === 'clear' || e.type === 'fail')) break;
  }
  return { state: s, types };
}

function playSolution(pack: PinPack, slots: PinSlots, levelIndex: number): StatePhysicsPin {
  let s = createStatePhysicsPin(9, { pack, slots });
  for (let l = 0; l < levelIndex; l++) {
    for (const id of pinSolutionIds(pack, l, slots)) {
      s = dispatchPhysicsPin(s, { type: 'pull', pinId: id }).state;
    }
    s = runUntilSettled(s).state;
    expect(s.phase).toBe('level-clear');
    s = dispatchPhysicsPin(s, { type: 'next' }).state;
  }
  return s;
}

describe('@games/kernel-physics-pin', () => {
  it('normalizes config and defines three packs with three levels each', () => {
    expect(normalizeConfigPhysicsPin({ pack: 'cosmos', slots: 'three' })).toEqual({ pack: 'cosmos', slots: 'three' });
    expect(normalizeConfigPhysicsPin({ pack: 'bad', slots: 'four' })).toEqual({ pack: 'workshop', slots: 'two' });
    expect(Object.keys(PIN_PACKS)).toEqual(['workshop', 'garden', 'cosmos']);
    for (const pack of Object.keys(PIN_LEVELS) as PinPack[]) {
      expect(PIN_LEVELS[pack].levels.length).toBe(3);
      for (const def of PIN_LEVELS[pack].levels) {
        expect(def.balls.length).toBe(3);
        expect(new Set(def.balls.map((b) => b.color)).size).toBe(3);
        expect(new Set(def.balls.map((b) => b.targetCup)).size).toBe(3);
        expect(def.cups.every((c) => c.x1 < c.x2)).toBe(true);
      }
    }
  });

  it('keeps resting balls on their support pins before any pin is pulled', () => {
    let s = createStatePhysicsPin(5, { pack: 'workshop', slots: 'three' });
    const start = s.balls.map((b) => ({ x: b.x, y: b.y }));
    for (let i = 0; i < 30; i++) s = dispatchPhysicsPin(s, { type: 'tick', ms: 100 }).state;
    expect(s.phase).toBe('playing');
    expect(s.pinsPulled).toBe(0);
    s.balls.forEach((b, i) => {
      expect(Math.abs(b.x - start[i]!.x)).toBeLessThan(2);
      expect(Math.abs(b.y - start[i]!.y)).toBeLessThan(3);
    });
  });

  it('clears every pack/level in both two-slot and three-slot modes', () => {
    for (const pack of ['workshop', 'garden', 'cosmos'] as PinPack[]) {
      for (const slots of ['two', 'three'] as PinSlots[]) {
        for (let li = 0; li < 3; li++) {
          let s = playSolution(pack, slots, li);
          const def = pinLevelDef(s);
          const sol = pinSolutionIds(pack, li, slots);
          for (const id of sol) s = dispatchPhysicsPin(s, { type: 'pull', pinId: id }).state;
          const res = runUntilSettled(s);
          expect(res.state.phase).toBe('level-clear');
          expect(res.state.balls.every((b) => b.landed && b.cupId === b.targetCup)).toBe(true);
          expect(res.state.pinsPulled).toBe(sol.length);
          expect(res.state.pinsPulled).toBeLessThanOrEqual(parForLevel(def, slots));
          expect(res.state.levelStars).toBe(3);
        }
      }
    }
  });

  it('fails with a wrong-cup event when a guide pin is pulled, losing one heart', () => {
    let s = createStatePhysicsPin(12, { pack: 'workshop', slots: 'two' });
    const def = pinLevelDef(s);
    const guide = def.pins.find((p) => p.kind === 'guide')!;
    s = dispatchPhysicsPin(s, { type: 'pull', pinId: guide.id }).state;
    s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'ws1-p1' }).state;
    s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'ws1-p2' }).state;
    const r = runUntilSettled(s);
    expect(r.state.phase).toBe('failed');
    expect(r.types).toContain('wrong-cup');
    expect(r.state.hearts).toBe(2);
    expect(r.state.endedReason).toBe('wrong-cup');
    // Retry restores balls and pins but keeps the lost heart.
    const retry = dispatchPhysicsPin(r.state, { type: 'retry' });
    expect(retry.events[0]?.type).toBe('retry');
    expect(retry.state.phase).toBe('playing');
    expect(retry.state.hearts).toBe(2);
    expect(retry.state.pinsPulled).toBe(0);
    expect(retry.state.removedPins).toEqual([]);
    expect(retry.state.balls.every((b) => !b.landed)).toBe(true);
  });

  it('ends the run after three failed attempts and awards fewer stars when extra pins are pulled', () => {
    let s = createStatePhysicsPin(3, { pack: 'garden', slots: 'two' });
    for (let attempt = 0; attempt < 3; attempt++) {
      s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'gd1-g1' }).state; // wrong guide on level 1
      s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'gd1-p0' }).state;
      s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'gd1-p1' }).state;
      s = dispatchPhysicsPin(s, { type: 'pull', pinId: 'gd1-g0' }).state;
      s = runUntilSettled(s).state;
      if (attempt < 2) {
        expect(s.phase).toBe('failed');
        s = dispatchPhysicsPin(s, { type: 'retry' }).state;
      }
    }
    expect(s.phase).toBe('done');
    expect(s.endedReason).toBe('no-hearts');
    expect(pinSummary(s).cleared).toBe(false);

    // Free extra pulls reduce stars below 3.
    let t = createStatePhysicsPin(4, { pack: 'garden', slots: 'two' });
    for (const id of ['gd1-p0', 'gd1-p1', 'gd1-g0', 'gd1-p2']) {
      t = dispatchPhysicsPin(t, { type: 'pull', pinId: id }).state;
    }
    t = runUntilSettled(t).state;
    expect(t.phase).toBe('level-clear');
    expect(t.levelStars).toBe(2);
  });

  it('advances levels and completes the pack with next/done events', () => {
    let s = createStatePhysicsPin(17, { pack: 'cosmos', slots: 'two' });
    for (let l = 0; l < 3; l++) {
      for (const id of pinSolutionIds('cosmos', l, 'two')) {
        s = dispatchPhysicsPin(s, { type: 'pull', pinId: id }).state;
      }
      const r = runUntilSettled(s);
      s = r.state;
      expect(s.phase).toBe('level-clear');
      const n = dispatchPhysicsPin(s, { type: 'next' });
      if (l < 2) {
        expect(n.events[0]?.type).toBe('next');
        expect(n.state.levelIndex).toBe(l + 1);
      } else {
        expect(n.events[0]?.type).toBe('done');
        expect(n.state.phase).toBe('done');
      }
      s = n.state;
    }
    const sum = pinSummary(s);
    expect(sum.cleared).toBe(true);
    expect(sum.stars).toBe(9);
    expect(sum.levelsCleared).toBe(3);
    expect(sum.score).toBeGreaterThan(0);
  });

  it('rejects invalid commands and duplicate pulls', () => {
    const s = createStatePhysicsPin(1, null);
    expect(dispatchPhysicsPin(s, { type: 'pull', pinId: 'nope' }).events[0]?.type).toBe('invalid');
    const pulled = dispatchPhysicsPin(s, { type: 'pull', pinId: 'ws1-p1' }).state;
    expect(dispatchPhysicsPin(pulled, { type: 'pull', pinId: 'ws1-p1' }).events[0]?.type).toBe('invalid');
    expect(dispatchPhysicsPin(s, { type: 'tick', ms: 0 }).events[0]?.type).toBe('invalid');
    expect(dispatchPhysicsPin(s, { type: 'next' }).events[0]?.type).toBe('invalid');
    expect(dispatchPhysicsPin(s, { type: 'retry' }).events[0]?.type).toBe('invalid');
  });
});