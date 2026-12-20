import { describe, expect, it } from 'vitest';
import {
  COLOR_GRID,
  COLOR_PALETTES,
  COLOR_PATTERN_ORDER,
  COLOR_PATTERNS,
  colorProgress,
  createStateColor,
  dispatchColor,
  normalizeConfigColor,
  tickColor,
  zoneColorHex,
  type StateColor,
} from '../src/index';

function solved(seed: number, pattern: 'flower' | 'cat' | 'sailboat'): StateColor {
  let state = createStateColor(seed, { pattern, palette: 'fresh' });
  for (const zone of state.zones) {
    let step = dispatchColor(state, { type: 'select', color: zone.number });
    state = step.state;
    step = dispatchColor(state, { type: 'fill', cell: zone.cells[0] as number });
    state = step.state;
  }
  return state;
}

describe('@games/kernel-color — 配置与图案数据', () => {
  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigColor(null)).toEqual({ pattern: 'flower', palette: 'fresh' });
    expect(normalizeConfigColor({ pattern: 'cat', palette: 'warm' })).toEqual({ pattern: 'cat', palette: 'warm' });
    expect(normalizeConfigColor({ pattern: 'nope', palette: 'weird' })).toEqual({ pattern: 'flower', palette: 'fresh' });
    expect(normalizeConfigColor({ pattern: 'sailboat' }).pattern).toBe('sailboat');
  });

  it('ships three valid 10×10 maps with color numbers inside 0..5', () => {
    expect(COLOR_PATTERN_ORDER.length).toBe(3);
    for (const id of COLOR_PATTERN_ORDER) {
      const def = COLOR_PATTERNS[id];
      expect(def.map.length).toBe(COLOR_GRID * COLOR_GRID);
      expect(def.map.every((v) => Number.isInteger(v) && v >= 0 && v <= 5)).toBe(true);
      expect(def.map.some((v) => v > 0)).toBe(true);
    }
  });

  it('derives ≥4 connected zones with contiguous cells and background cells unassigned', () => {
    for (const id of COLOR_PATTERN_ORDER) {
      const state = createStateColor(1, { pattern: id });
      expect(state.totalZones).toBeGreaterThanOrEqual(4);
      expect(state.zones.length).toBe(state.totalZones);
      expect(state.filled.every((f) => f === false)).toBe(true);
      for (const zone of state.zones) {
        expect(zone.cells.length).toBeGreaterThan(0);
        expect(zone.number).toBeGreaterThanOrEqual(1);
        for (const cell of zone.cells) {
          expect(state.cells[cell]).toBe(zone.number);
          expect(state.zoneOfCell[cell]).toBe(zone.id);
        }
      }
      const backgrounds = state.cells.filter((v) => v === 0).length;
      expect(state.zoneOfCell.filter((z) => z === -1).length).toBe(backgrounds);
    }
  });
});

describe('@games/kernel-color — 操作与计分', () => {
  it('selects a palette color and ignores invalid or repeated selections', () => {
    let state = createStateColor(7, { pattern: 'flower' });
    let step = dispatchColor(state, { type: 'select', color: 3 });
    state = step.state;
    expect(state.selected).toBe(3);
    expect(step.events).toEqual([{ type: 'select', color: 3 }]);
    step = dispatchColor(state, { type: 'select', color: 3 });
    expect(step.events).toEqual([]);
    step = dispatchColor(state, { type: 'select', color: 0 });
    expect(step.state.selected).toBe(3);
    expect(step.events).toEqual([]);
    step = dispatchColor(state, { type: 'select', color: 9 });
    expect(step.events).toEqual([]);
  });

  it('paints a matching zone, adds 10 points and increments progress', () => {
    const start = createStateColor(7, { pattern: 'flower' });
    const zone = start.zones.find((z) => z.number === 2) as (typeof start.zones)[number];
    let step = dispatchColor(start, { type: 'select', color: 2 });
    step = dispatchColor(step.state, { type: 'fill', cell: zone.cells[0] as number });
    expect(step.state.score).toBe(10);
    expect(step.state.filledCount).toBe(1);
    expect(step.state.filled[zone.id]).toBe(true);
    expect(step.state.mistakes).toBe(0);
    expect(step.events[0]).toMatchObject({ type: 'paint', correct: true, points: 10, score: 10 });
    expect(colorProgress(step.state)).toBeCloseTo(1 / start.totalZones, 9);
    // Tapping the same filled zone again is a no-op.
    const again = dispatchColor(step.state, { type: 'fill', cell: zone.cells[0] as number });
    expect(again.events).toEqual([]);
    expect(again.state.score).toBe(10);
  });

  it('paints the whole zone from any single cell of that zone', () => {
    const start = createStateColor(7, { pattern: 'flower' });
    const zone = start.zones.find((z) => z.cells.length > 1) as (typeof start.zones)[number];
    let step = dispatchColor(start, { type: 'select', color: zone.number });
    step = dispatchColor(step.state, { type: 'fill', cell: zone.cells[zone.cells.length - 1] as number });
    expect(step.state.filled[zone.id]).toBe(true);
    expect(step.state.filledCount).toBe(1);
  });

  it('charges a mistake on a wrong color, never dropping score below zero', () => {
    const start = createStateColor(7, { pattern: 'cat' });
    const zone = start.zones.find((z) => z.number === 1) as (typeof start.zones)[number];
    let state = start;
    // Wrong at score 0: mistake counted, points delta 0.
    let step = dispatchColor(state, { type: 'select', color: 2 });
    step = dispatchColor(step.state, { type: 'fill', cell: zone.cells[0] as number });
    state = step.state;
    expect(state.mistakes).toBe(1);
    expect(state.score).toBe(0);
    expect(state.filledCount).toBe(0);
    expect(state.last).toEqual({ zone: zone.id, number: 1, correct: false, points: 0 });
    // Earn points then make a wrong tap: capped at -4.
    state = dispatchColor(state, { type: 'select', color: 1 }).state;
    state = dispatchColor(state, { type: 'fill', cell: zone.cells[0] as number }).state;
    expect(state.score).toBe(10);
    const other = start.zones.find((z) => z.id !== zone.id && z.number !== 2) as (typeof start.zones)[number];
    state = dispatchColor(state, { type: 'select', color: 2 }).state;
    state = dispatchColor(state, { type: 'fill', cell: other.cells[0] as number }).state;
    expect(state.score).toBe(6);
    expect(state.mistakes).toBe(2);
  });

  it('ignores background cells and out-of-range cells', () => {
    const start = createStateColor(3, { pattern: 'sailboat' });
    const bg = start.cells.findIndex((v) => v === 0);
    const bgStep = dispatchColor(start, { type: 'fill', cell: bg });
    expect(bgStep.events).toEqual([]);
    expect(bgStep.state.score).toBe(0);
    expect(dispatchColor(start, { type: 'fill', cell: -1 }).events).toEqual([]);
    expect(dispatchColor(start, { type: 'fill', cell: 999 }).events).toEqual([]);
  });

  it('ends with a done event once every zone is filled and becomes inert afterwards', () => {
    let state = createStateColor(9, { pattern: 'flower' });
    let doneEvents = 0;
    for (const zone of state.zones) {
      state = dispatchColor(state, { type: 'select', color: zone.number }).state;
      const step = dispatchColor(state, { type: 'fill', cell: zone.cells[0] as number });
      state = step.state;
      doneEvents += step.events.filter((e) => e.type === 'done').length;
    }
    expect(state.status).toBe('done');
    expect(doneEvents).toBe(1);
    expect(state.filledCount).toBe(state.totalZones);
    expect(state.score).toBe(state.totalZones * 10);
    expect(colorProgress(state)).toBe(1);
    const after = dispatchColor(state, { type: 'fill', cell: state.zones[0]?.cells[0] as number });
    expect(after.events).toEqual([]);
    expect(after.state.status).toBe('done');
  });

  it('tickColor accumulates elapsed time only while playing', () => {
    let state = createStateColor(5, { pattern: 'cat' });
    state = tickColor(state, 250);
    state = tickColor(state, 500);
    expect(state.elapsedMs).toBe(750);
    expect(tickColor(state, -100).elapsedMs).toBe(750);
    expect(tickColor(state, NaN).elapsedMs).toBe(750);
    const finished = solved(5, 'cat');
    expect(tickColor(finished, 1000).elapsedMs).toBe(0);
    expect(solved(5, 'flower').status).toBe('done');
  });

  it('exposes palette hex colors for both palettes', () => {
    expect(zoneColorHex('fresh', 1)).toBe(COLOR_PALETTES.fresh.colors[1]);
    expect(zoneColorHex('warm', 4)).toBe(COLOR_PALETTES.warm.colors[4]);
    expect(zoneColorHex('fresh', 99)).toBe('#94a3b8');
    expect(Object.keys(COLOR_PALETTES.fresh.colors).length).toBe(5);
    expect(Object.keys(COLOR_PALETTES.warm.colors).length).toBe(5);
  });
});