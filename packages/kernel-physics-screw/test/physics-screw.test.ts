import { describe, expect, it } from 'vitest';
import {
  SCREW_COLORS,
  SCREW_MAX_HEARTS,
  SCREW_PACKS,
  createStatePhysicsScrew,
  dispatchPhysicsScrew,
  normalizeConfigPhysicsScrew,
  physicsScrewAll,
  physicsScrewIsVisible,
  physicsScrewLevel,
  physicsScrewPlateMap,
  physicsScrewSignature,
  physicsScrewSolution,
  physicsScrewSummary,
  physicsScrewTrayCapacity,
  physicsScrewVisibleIds,
  screwCirclePoly,
  screwHexPoly,
  screwRectPoly,
  type ScrewPack,
  type ScrewPhase,
  type ScrewTrayMode,
} from '../src/index';

function playAll(pack: ScrewPack, tray: ScrewTrayMode): { state: ReturnType<typeof createStatePhysicsScrew>; phases: ScrewPhase[]; totalTaps: number; solutionLengths: number[] } {
  let s = createStatePhysicsScrew(17, { pack, tray });
  const phases: ScrewPhase[] = [];
  let totalTaps = 0;
  const solutionLengths: number[] = [];
  for (let li = 0; li < 3; li += 1) {
    expect(s.levelIndex).toBe(li);
    const sol = physicsScrewSolution(pack, li, tray);
    expect(sol, `${pack}/${tray}/level${li + 1} should be solvable`).not.toBeNull();
    const ids = sol as string[];
    solutionLengths.push(ids.length);
    for (const id of ids) {
      expect(physicsScrewIsVisible(s, id)).toBe(true);
      const r = dispatchPhysicsScrew(s, { type: 'tap', screwId: id });
      expect(r.events.some((e) => e.type === 'invalid')).toBe(false);
      s = r.state;
      totalTaps += 1;
      if (s.phase !== 'playing') break;
    }
    expect(s.phase).toBe('level-clear');
    expect(s.levelStars).toBe(3);
    phases.push(s.phase);
    const next = dispatchPhysicsScrew(s, { type: 'next' });
    s = next.state;
  }
  return { state: s, phases, totalTaps, solutionLengths };
}

describe('@games/kernel-physics-screw', () => {
  it('normalizes config and builds layered plates with hidden screws under upper plates', () => {
    expect(normalizeConfigPhysicsScrew({ pack: 'cockpit', tray: 'four' })).toEqual({ pack: 'cockpit', tray: 'four' });
    expect(normalizeConfigPhysicsScrew({ pack: 'bad', tray: 'x' })).toEqual({ pack: 'workshop', tray: 'five' });
    expect(Object.keys(SCREW_PACKS)).toEqual(['workshop', 'watchmaker', 'cockpit']);
    expect(physicsScrewTrayCapacity('five')).toBe(5);
    expect(physicsScrewTrayCapacity('four')).toBe(4);
    for (const pack of Object.keys(SCREW_PACKS) as ScrewPack[]) {
      for (let li = 0; li < 3; li += 1) {
        const def = physicsScrewLevel(pack, li);
        expect(def.plates.length).toBeGreaterThanOrEqual(3);
        const all = physicsScrewAll(def);
        expect(all.length).toBe(def.plates.reduce((n, p) => n + p.screws.length, 0));
        expect(all.every((s) => SCREW_COLORS.includes(s.color))).toBe(true);
        expect(physicsScrewPlateMap(def).size).toBe(def.plates.length);
        const state = (() => {
          // Use a fresh state at the target level via next/clear to keep geometry consistent.
          let s = createStatePhysicsScrew(1, { pack, tray: 'five' });
          for (let i = 0; i < li; i += 1) {
            const sol = physicsScrewSolution(pack, i, 'five') ?? [];
            for (const id of sol) s = dispatchPhysicsScrew(s, { type: 'tap', screwId: id }).state;
            s = dispatchPhysicsScrew(s, { type: 'next' }).state;
          }
          return s;
        })();
        const visible = physicsScrewVisibleIds(state);
        expect(visible.length).toBeGreaterThan(0);
        expect(visible.length).toBeLessThanOrEqual(all.length);
        for (const id of visible) expect(physicsScrewIsVisible(state, id)).toBe(true);
        const hidden = all.find((screw) => !visible.includes(screw.id));
        if (hidden) {
          const r = dispatchPhysicsScrew(state, { type: 'tap', screwId: hidden.id });
          expect(r.events.some((e) => e.type === 'invalid' && e.reason === 'hidden')).toBe(true);
          expect(r.state.removedScrews.length).toBe(state.removedScrews.length);
        }
      }
    }
  });

  it('generates rect, circle and hex screw plate polygons', () => {
    const rect = screwRectPoly(10, 20, 80, 40);
    expect(rect.length).toBeGreaterThanOrEqual(8);
    expect(rect.every((p) => p.x >= 10 && p.x <= 90 && p.y >= 20 && p.y <= 60)).toBe(true);
    const circle = screwCirclePoly(50, 50, 20, 16);
    expect(circle.length).toBe(16);
    expect(circle.every((p) => Math.abs(Math.hypot(p.x - 50, p.y - 50) - 20) < 1e-6)).toBe(true);
    const hex = screwHexPoly(50, 50, 20, 30);
    expect(hex.length).toBe(6);
    expect(hex.every((p) => Math.abs(Math.hypot(p.x - 50, p.y - 50) - 20) < 1e-6)).toBe(true);
  });

  it('solves every level in all packs under five-slot and four-slot trays with full stars', () => {
    let totalRuns = 0;
    for (const pack of ['workshop', 'watchmaker', 'cockpit'] as ScrewPack[]) {
      for (const tray of ['five', 'four'] as ScrewTrayMode[]) {
        const out = playAll(pack, tray);
        expect(out.state.phase).toBe('done');
        expect(out.state.endedReason).toBe('all-clear');
        expect(out.totalTaps).toBe(out.solutionLengths.reduce((a, b) => a + b, 0));
        const summary = physicsScrewSummary(out.state);
        expect(summary.cleared).toBe(true);
        expect(summary.levelsCleared).toBe(3);
        expect(summary.stars).toBe(9);
        expect(summary.score).toBeGreaterThan(0);
        expect(out.solutionLengths.every((n) => n > 0)).toBe(true);
        totalRuns += 1;
      }
    }
    expect(totalRuns).toBe(6);
  });

  it('rejects phase misuse and keeps the signature stable', () => {
    const s = createStatePhysicsScrew(5, { pack: 'watchmaker', tray: 'four' });
    expect(physicsScrewSignature(s)).toBe('watchmaker:four');
    expect(s.hearts).toBe(SCREW_MAX_HEARTS);
    expect(dispatchPhysicsScrew(s, { type: 'next' }).events.some((e) => e.type === 'invalid')).toBe(true);
    expect(dispatchPhysicsScrew(s, { type: 'retry' }).events.some((e) => e.type === 'invalid')).toBe(true);
    expect(dispatchPhysicsScrew(s, { type: 'tap', screwId: 'nope' }).events.some((e) => e.type === 'invalid')).toBe(true);
    expect(dispatchPhysicsScrew(s, { type: 'tap', screwId: '' }).events.some((e) => e.type === 'invalid')).toBe(true);
  });
});