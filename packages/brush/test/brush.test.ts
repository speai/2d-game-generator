import { describe, expect, it } from 'vitest';
import {
  cellIndexAt,
  createMask,
  floodFill,
  labelRegions,
  maskCount,
  maskCoverage,
  maskReveal,
  regionCells,
  resetMask,
  sampleStroke,
  strokeReveal,
} from '../src/index';

describe('@games/brush — GridMask 遮罩', () => {
  it('createMask clamps dimensions and resetMask clears every cell', () => {
    const mask = createMask(0, -4);
    expect(mask.cols).toBe(1);
    expect(mask.rows).toBe(1);
    const big = createMask(4, 3);
    expect(big.cells.length).toBe(12);
    maskReveal(big, 0.5, 0.5, 1, 1);
    expect(maskCount(big)).toBe(12);
    expect(maskCoverage(big)).toBe(1);
    resetMask(big);
    expect(maskCount(big)).toBe(0);
    expect(maskCoverage(big)).toBe(0);
  });

  it('maskReveal marks cells whose centres fall inside the ellipse and is idempotent', () => {
    const mask = createMask(4, 4);
    // A tiny ellipse at the centre of cell (0,0) = (0.125, 0.125).
    const first = maskReveal(mask, 0.125, 0.125, 0.05, 0.05);
    expect(first).toBe(1);
    expect(mask.cells[0]).toBe(1);
    expect(maskReveal(mask, 0.125, 0.125, 0.05, 0.05)).toBe(0);
    // Full-surface brush reveals everything exactly once.
    const rest = maskReveal(mask, 0.5, 0.5, 1, 1);
    expect(rest).toBe(15);
    expect(maskCount(mask)).toBe(16);
  });

  it('maskReveal ignores non-positive or non-finite radii and clamps out-of-range points', () => {
    const mask = createMask(5, 5);
    expect(maskReveal(mask, 0.5, 0.5, 0, 0.1)).toBe(0);
    expect(maskReveal(mask, 0.5, 0.5, NaN, 0.1)).toBe(0);
    expect(maskReveal(mask, -3, -3, 0.2, 0.2)).toBeGreaterThan(0);
    expect(mask.cells[0]).toBe(1);
  });
});

describe('@games/brush — 笔触采样与连续涂抹', () => {
  it('sampleStroke interpolates evenly, excludes the start and includes the exact end', () => {
    const pts = sampleStroke({ x: 0, y: 0 }, { x: 0.3, y: 0.4 }, 0.1);
    // Distance is 0.5 → 5 even steps.
    expect(pts.length).toBe(5);
    expect(pts[0]!.x).toBeCloseTo(0.06, 9);
    expect(pts[0]!.y).toBeCloseTo(0.08, 9);
    expect(pts[pts.length - 1]).toEqual({ x: 0.3, y: 0.4 });
    expect(pts.every((p, i) => Math.abs(p.x - 0.06 * (i + 1)) < 1e-9)).toBe(true);
  });

  it('sampleStroke returns empty for a zero-length move', () => {
    expect(sampleStroke({ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.2 }, 0.05)).toEqual([]);
  });

  it('strokeReveal marks a continuous line without gaps between sparse pointer samples', () => {
    const mask = createMask(40, 4);
    const added = strokeReveal(mask, { x: 0.05, y: 0.5 }, { x: 0.95, y: 0.5 }, 0.03, 0.4, 0.02);
    expect(added).toBeGreaterThanOrEqual(36);
    // Every column on the middle row band must be covered: no gaps.
    for (let c = 2; c < 38; c++) expect(mask.cells[(2) * 40 + c]).toBe(1);
    expect(added).toBe(maskCount(mask));
  });

  it('cellIndexAt clamps to valid grid bounds', () => {
    expect(cellIndexAt(0, 0, 8, 6)).toBe(0);
    expect(cellIndexAt(1, 1, 8, 6)).toBe(47);
    expect(cellIndexAt(0.5, 0.5, 8, 6)).toBe(3 * 8 + 4);
    expect(cellIndexAt(-5, 9, 8, 6)).toBe(40);
    expect(cellIndexAt(NaN, NaN, 8, 6)).toBe(0);
  });
});

describe('@games/brush — 区域连通与填充', () => {
  const map = [
    0, 1, 1, 0, 2,
    0, 1, 0, 0, 2,
    3, 3, 0, 2, 2,
  ];

  it('floodFill collects the 4-connected same-value component', () => {
    const cells = floodFill(map, 5, 3, 1);
    expect(cells.slice().sort((a, b) => a - b)).toEqual([1, 2, 6]);
    expect(floodFill(map, 5, 3, 9).slice().sort((a, b) => a - b)).toEqual([4, 9, 13, 14]);
    expect(floodFill(map, 5, 3, -1)).toEqual([]);
    expect(floodFill(map, 5, 3, 999)).toEqual([]);
  });

  it('labelRegions assigns component ids, skips background and reports sizes', () => {
    const res = labelRegions(map, 5, 3, 0);
    expect(res.count).toBe(3);
    expect(res.labels[0]).toBe(-1);
    expect(res.labels[1]).toBe(res.labels[2]);
    expect(res.labels[1]).toBe(res.labels[6]);
    expect(res.labels[4]).toBe(res.labels[9]);
    expect(res.labels[9]).toBe(res.labels[13]);
    expect(res.labels[10]).toBe(res.labels[11]);
    expect(res.sizes.reduce((a, b) => a + b, 0)).toBe(9);
    expect(regionCells(res.labels, res.labels[1])).toEqual([1, 2, 6]);
  });

  it('labelRegions treats diagonal-only cells as separate components', () => {
    const diag = [1, 0, 0, 1];
    const res = labelRegions(diag, 2, 2);
    expect(res.count).toBe(2);
    expect(res.sizes).toEqual([1, 1]);
    expect(res.labels).toEqual([0, -1, -1, 1]);
  });
});