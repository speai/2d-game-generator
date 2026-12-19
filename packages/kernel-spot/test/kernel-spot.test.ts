import { describe, expect, it } from 'vitest';
import {
  createStateSpot,
  dispatchSpot,
  normalizeConfigSpot,
  SPOT_HIT_RADIUS,
  SPOT_SCENES,
  spotCandidate,
  spotScene,
  spotScore,
  type ConfigSpot,
  type StateSpot,
} from '../src/index';

function spotsOf(config: ConfigSpot): readonly { id: string; x: number; y: number }[] {
  return spotScene(config).spots;
}

describe('kernel-spot', () => {
  it('normalizes config and ships two scenes with 7 well-spaced candidates', () => {
    expect(normalizeConfigSpot()).toEqual({ scene: 'garden', spots: 5 });
    expect(normalizeConfigSpot({ scene: 'camp', spots: 7 })).toEqual({ scene: 'camp', spots: 7 });
    expect(normalizeConfigSpot({ scene: 'space', spots: 9 })).toEqual({ scene: 'garden', spots: 5 });
    expect(normalizeConfigSpot({ scene: 'camp', spots: '7' })).toEqual({ scene: 'camp', spots: 7 });
    for (const id of ['garden', 'camp'] as const) {
      const scene = SPOT_SCENES[id];
      expect(scene.spots).toHaveLength(7);
      expect(new Set(scene.spots.map((s) => s.id)).size).toBe(7);
      for (let i = 0; i < scene.spots.length; i++) {
        const a = scene.spots[i]!;
        expect(a.x).toBeGreaterThan(0);
        expect(a.x).toBeLessThan(scene.width);
        expect(a.y).toBeGreaterThan(0);
        expect(a.y).toBeLessThan(scene.height);
        for (let j = i + 1; j < scene.spots.length; j++) {
          const b = scene.spots[j]!;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          expect(dist).toBeGreaterThan(SPOT_HIT_RADIUS * 2);
        }
      }
    }
  });

  it('picks a deterministic subset of candidates for a seed', () => {
    const a = createStateSpot(42, { scene: 'garden', spots: 5 });
    const b = createStateSpot(42, { scene: 'garden', spots: 5 });
    expect(a.selected).toEqual(b.selected);
    expect(a.selected).toHaveLength(5);
    expect(new Set(a.selected).size).toBe(5);
    const ids = spotsOf(a.config).map((s) => s.id);
    expect(a.selected.every((id) => ids.includes(id))).toBe(true);
    expect(a.found).toEqual([]);
    expect(a.misses).toBe(0);
    expect(a.status).toBe('playing');
    const seven = createStateSpot(42, { scene: 'camp', spots: 7 });
    expect(seven.selected).toHaveLength(7);
    expect(new Set(seven.selected).size).toBe(7);
    const other = createStateSpot(43, { scene: 'garden', spots: 5 });
    expect(other.selected).not.toEqual(a.selected);
  });

  it('finds a difference when clicked inside the radius and counts misses outside', () => {
    const s = createStateSpot(7, { scene: 'garden', spots: 5 });
    const firstId = s.selected[0]!;
    const c = spotCandidate(s.config, firstId)!;
    const found = dispatchSpot(s, { type: 'click', x: c.x + 10, y: c.y - 8 });
    expect(found.events).toEqual([{ type: 'found', id: firstId, remaining: 4 }]);
    expect(found.state.found).toEqual([firstId]);
    expect(found.state.clicks).toBe(1);
    expect(found.state.status).toBe('playing');

    const miss = dispatchSpot(found.state, { type: 'click', x: 5, y: 5 });
    expect(miss.events).toEqual([{ type: 'miss', misses: 1 }]);
    expect(miss.state.misses).toBe(1);
    expect(miss.state.clicks).toBe(2);
    expect(miss.state.found).toEqual([firstId]);
  });

  it('ignores clicks on an already-found difference and non-finite coordinates', () => {
    const s = createStateSpot(9, { scene: 'camp', spots: 5 });
    const id = s.selected[0]!;
    const c = spotCandidate(s.config, id)!;
    const first = dispatchSpot(s, { type: 'click', x: c.x, y: c.y }).state;
    expect(dispatchSpot(first, { type: 'click', x: c.x, y: c.y }).state).toBe(first);
    expect(dispatchSpot(s, { type: 'click', x: Number.NaN, y: 10 }).state).toBe(s);
    expect(dispatchSpot(s, { type: 'click', x: Infinity, y: 10 }).events).toEqual([]);
  });

  it('hint reveals an unfound difference at the cost of one miss', () => {
    const s = createStateSpot(5, { scene: 'garden', spots: 5 });
    const hint = dispatchSpot(s, { type: 'hint' });
    expect(hint.events).toEqual([{ type: 'hint', id: s.selected[0], misses: 1 }]);
    expect(hint.state.misses).toBe(1);
    expect(hint.state.hints).toBe(1);
    expect(hint.state.found).toEqual([]);
    const next = dispatchSpot(hint.state, { type: 'hint' });
    expect(next.events[0]).toMatchObject({ type: 'hint', id: s.selected[1], misses: 2 });
  });

  it('emits won when every difference is found and exposes penalties in the score', () => {
    let s: StateSpot = createStateSpot(3, { scene: 'garden', spots: 5 });
    expect(spotScore(s)).toBe(1000);
    for (let i = 0; i < s.selected.length; i++) {
      const c = spotCandidate(s.config, s.selected[i]!)!;
      const res = dispatchSpot(s, { type: 'click', x: c.x, y: c.y });
      s = res.state;
      if (i < s.selected.length - 1) expect(res.events.map((e) => e.type)).toEqual(['found']);
      else expect(res.events.map((e) => e.type)).toEqual(['found', 'won']);
    }
    expect(s.status).toBe('won');
    expect(s.found).toEqual(s.selected);
    expect(s.clicks).toBe(5);
    expect(spotScore(s)).toBe(1000);
    expect(dispatchSpot(s, { type: 'click', x: 1, y: 1 }).state).toBe(s);
    expect(dispatchSpot(s, { type: 'hint' }).events).toEqual([]);

    let p: StateSpot = createStateSpot(3, { scene: 'garden', spots: 5 });
    p = dispatchSpot(p, { type: 'click', x: 4, y: 4 }).state;
    const hinted = dispatchSpot(p, { type: 'hint' });
    expect(spotScore(hinted.state)).toBe(1000 - 2 * 80);
  });
});