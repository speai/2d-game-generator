import { describe, expect, it } from 'vitest';
import {
  createStateLaser,
  dispatchLaser,
  flipOrient,
  laserWon,
  normalizeConfigLaser,
  reflectDir,
  traceLaser,
  type StateLaser,
} from '../src/index';

function solvedState(s: StateLaser): StateLaser {
  return {
    ...s,
    slots: s.slots.map((slot, i) => ({ ...slot, orient: s.solution[i]! })),
  };
}

describe('kernel-laser', () => {
  it('normalizes levels and reflects every incoming direction correctly', () => {
    expect(normalizeConfigLaser(null)).toEqual({ level: 'normal', size: 8, turns: 3 });
    expect(normalizeConfigLaser({ level: 'easy' })).toEqual({ level: 'easy', size: 7, turns: 2 });
    expect(normalizeConfigLaser({ level: 'hard' }).turns).toBe(4);
    expect(flipOrient('/')).toBe('\\');
    const right = { dr: 0, dc: 1 };
    expect(reflectDir(right, '/')).toEqual({ dr: -1, dc: 0 });
    expect(reflectDir(right, '\\')).toEqual({ dr: 1, dc: 0 });
    expect(reflectDir({ dr: 1, dc: 0 }, '/')).toEqual({ dr: 0, dc: -1 });
    expect(reflectDir({ dr: 1, dc: 0 }, '\\')).toEqual({ dr: 0, dc: 1 });
  });

  it('traces straight beams, wall blocks, off-grid exits and loops', () => {
    const base = {
      size: 5,
      source: { r: 2, c: 0, dr: 0, dc: 1 },
      target: { r: 2, c: 4 },
      walls: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => false)),
      slots: [],
    };
    const straight = traceLaser(base);
    expect(straight.hitTarget).toBe(true);
    expect(straight.cells.length).toBe(5);

    const walled = {
      ...base,
      walls: base.walls.map((row, r) => row.map((v, c) => r === 2 && c === 3 ? true : v)),
    };
    const blocked = traceLaser(walled);
    expect(blocked.hitTarget).toBe(false);
    expect(blocked.cells.length).toBe(4);

    const miss = traceLaser({ ...base, target: { r: 4, c: 4 } });
    expect(miss.exited).toBe(true);
    expect(miss.hitTarget).toBe(false);

    // Source starts on a loop corner heading up; the corner mirror turns it right
    // into a closed 2×2 loop, so the same (cell, direction) state repeats.
    const loop = traceLaser({
      size: 5,
      source: { r: 1, c: 1, dr: -1, dc: 0 },
      target: { r: 3, c: 3 },
      walls: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => false)),
      slots: [
        { r: 1, c: 1, orient: '/' },
        { r: 1, c: 2, orient: '\\' },
        { r: 2, c: 2, orient: '/' },
        { r: 2, c: 1, orient: '\\' },
      ],
    });
    expect(loop.loop).toBe(true);
    expect(loop.hitTarget).toBe(false);
  });

  it('generates deterministic solvable puzzles for every level', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (const seed of [1, 7, 20261219]) {
        const a = createStateLaser(seed, { level });
        const b = createStateLaser(seed, { level });
        expect(a.source).toEqual(b.source);
        expect(a.target).toEqual(b.target);
        expect(a.walls).toEqual(b.walls);
        expect(a.slots).toEqual(b.slots);
        expect(a.solution).toEqual(b.solution);
        expect(a.slots.length).toBe(normalizeConfigLaser({ level }).turns);
        expect(traceLaser(solvedState(a)).hitTarget).toBe(true);
        expect(traceLaser(a).hitTarget).toBe(false);
        expect(a.status).toBe('playing');
      }
    }
  });

  it('rotates slots, wins when the target is hit and ignores invalid slots', () => {
    const s = createStateLaser(11, { level: 'easy' });
    expect(dispatchLaser(s, { type: 'rotate', r: 99, c: 99 }).state).toBe(s);
    const slot = s.slots[0]!;
    const res = dispatchLaser(s, { type: 'rotate', r: slot.r, c: slot.c });
    expect(res.state.slots[0]!.orient).toBe(s.solution[0]);
    expect(res.state.moves).toBe(1);
    let cur = s;
    for (const s2 of s.slots) {
      cur = dispatchLaser(cur, { type: 'rotate', r: s2.r, c: s2.c }).state;
    }
    expect(cur.status).toBe('won');
    expect(laserWon(cur)).toBe(true);
    // Further rotations are ignored once won.
    expect(dispatchLaser(cur, { type: 'rotate', r: s.slots[0]!.r, c: s.slots[0]!.c }).state).toBe(cur);
  });

  it('hints one wrong slot at a time and resets to the initial layout', () => {
    const s = createStateLaser(22, { level: 'normal' });
    let cur = s;
    let guard = 0;
    while (cur.status === 'playing' && guard < 10) {
      const res = dispatchLaser(cur, { type: 'hint' });
      expect(res.events[0]?.type).toBe('hinted');
      cur = res.state;
      guard += 1;
    }
    expect(cur.status).toBe('won');
    expect(cur.hintsUsed).toBe(s.slots.length);
    const reset = dispatchLaser(cur, { type: 'reset' }).state;
    expect(reset.status).toBe('playing');
    expect(reset.moves).toBe(0);
    expect(reset.hintsUsed).toBe(0);
    expect(reset.slots.map((x) => x.orient)).toEqual(s.initial);
  });
});