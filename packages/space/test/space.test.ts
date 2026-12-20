import { describe, expect, it } from 'vitest';
import {
  boundsOf,
  hexDistance,
  hexFromKey,
  hexInRadius,
  hexKey,
  hexNeighbors,
  hexRound,
  hexToPixel,
  normalizeAngle,
  orthoAdjacent,
  orthoNeighbors,
  orthoSegmentsCross,
  pixelToHex,
  pointInPolygon,
  pointOnSegment,
  polygonArea,
  polygonCentroid,
  polygonEquals,
  polygonsOverlap,
  reflectPoints,
  rotatePoint,
  rotatePoints,
  snapAngle,
  translatePoints,
  type Point,
} from '../src/index';

const square: Point[] = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
];

describe('@games/space geometry', () => {
  it('normalizes and snaps angles', () => {
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(Math.PI, 9);
    expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo((Math.PI * 3) / 2, 9);
    expect(snapAngle(Math.PI / 4 + 0.02, Math.PI / 4, 0.1)).toBeCloseTo(Math.PI / 4, 9);
    expect(snapAngle(0.5, Math.PI / 4, 0.1)).toBeCloseTo(0.5, 9);
  });

  it('rotates and reflects points', () => {
    const p = rotatePoint({ x: 1, y: 0 }, Math.PI / 2);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(1, 9);
    const pivoted = rotatePoint({ x: 2, y: 1 }, Math.PI, { x: 1, y: 1 });
    expect(pivoted.x).toBeCloseTo(0, 9);
    expect(pivoted.y).toBeCloseTo(1, 9);
    expect(reflectPoints([{ x: 2, y: 3 }], 'x')).toEqual([{ x: 2, y: -3 }]);
    expect(reflectPoints([{ x: 2, y: 3 }], 'y')).toEqual([{ x: -2, y: 3 }]);
    expect(translatePoints([{ x: 1, y: 2 }], 3, -1)).toEqual([{ x: 4, y: 1 }]);
  });

  it('computes bounds, area and centroid', () => {
    const b = boundsOf(square);
    expect(b).toMatchObject({ minX: 0, minY: 0, maxX: 4, maxY: 4, width: 4, height: 4, cx: 2, cy: 2 });
    expect(boundsOf([])).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, cx: 0, cy: 0 });
    expect(polygonArea(square)).toBe(16);
    expect(polygonCentroid(square)).toEqual({ x: 2, y: 2 });
    expect(polygonCentroid([])).toEqual({ x: 0, y: 0 });
  });

  it('checks point on segment and in polygon (including boundary)', () => {
    expect(pointOnSegment({ x: 2, y: 0 }, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(true);
    expect(pointOnSegment({ x: 2, y: 1 }, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
    expect(pointInPolygon({ x: 2, y: 2 }, square)).toBe(true);
    expect(pointInPolygon({ x: 4, y: 2 }, square)).toBe(true);
    expect(pointInPolygon({ x: 5, y: 2 }, square)).toBe(false);
  });

  it('detects convex polygon interior overlap but allows shared edges', () => {
    const right: Point[] = [
      { x: 4, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 4 },
      { x: 4, y: 4 },
    ];
    const overlapSq: Point[] = [
      { x: 3, y: 1 },
      { x: 5, y: 1 },
      { x: 5, y: 3 },
      { x: 3, y: 3 },
    ];
    expect(polygonsOverlap(square, right)).toBe(false);
    expect(polygonsOverlap(square, overlapSq)).toBe(true);
    expect(polygonsOverlap(square, square)).toBe(true);
    expect(polygonsOverlap(square, [])).toBe(false);
  });

  it('compares polygons as unordered vertex sets', () => {
    const rotated = rotatePoints(square, Math.PI / 2, { x: 2, y: 2 });
    expect(polygonEquals(square, rotated)).toBe(true);
    const moved = translatePoints(square, 1, 0);
    expect(polygonEquals(square, moved)).toBe(false);
    const tri = square.slice(0, 3);
    expect(polygonEquals(tri, square)).toBe(false);
  });
});

describe('@games/space orthogonal grid', () => {
  it('returns in-bounds 4-neighbors', () => {
    expect(orthoNeighbors({ r: 0, c: 0 }, 3, 3)).toEqual([
      { r: 1, c: 0 },
      { r: 0, c: 1 },
    ]);
    expect(orthoNeighbors({ r: 1, c: 1 }, 3, 3)).toHaveLength(4);
    expect(orthoNeighbors({ r: 2, c: 2 }, 3, 3)).toEqual([
      { r: 1, c: 2 },
      { r: 2, c: 1 },
    ]);
  });

  it('checks adjacency and segment crossing', () => {
    expect(orthoAdjacent({ r: 1, c: 1 }, { r: 1, c: 2 })).toBe(true);
    expect(orthoAdjacent({ r: 1, c: 1 }, { r: 2, c: 2 })).toBe(false);
    expect(orthoSegmentsCross({ r: 1, c: 0 }, { r: 1, c: 4 }, { r: 0, c: 2 }, { r: 4, c: 2 })).toBe(true);
    // endpoints touching a bridge ends are not crossing
    expect(orthoSegmentsCross({ r: 1, c: 0 }, { r: 1, c: 4 }, { r: 0, c: 2 }, { r: 1, c: 2 })).toBe(false);
    // parallel or collinear bridges don't cross
    expect(orthoSegmentsCross({ r: 1, c: 0 }, { r: 1, c: 4 }, { r: 2, c: 0 }, { r: 2, c: 4 })).toBe(false);
    expect(orthoSegmentsCross({ r: 1, c: 0 }, { r: 1, c: 4 }, { r: 1, c: 2 }, { r: 1, c: 5 })).toBe(false);
  });
});

describe('@games/space hexagonal axial grid', () => {
  it('round-trips keys and rounds fractional axial coords', () => {
    expect(hexKey(2, -3)).toBe('2,-3');
    expect(hexFromKey('2,-3')).toEqual({ q: 2, r: -3 });
    expect(hexFromKey('bad')).toBeNull();
    expect(hexRound(0.1, -0.05)).toEqual({ q: 0, r: 0 });
    const h = hexToPixel({ q: 2, r: -1 }, 10);
    expect(pixelToHex(h, 10)).toEqual({ q: 2, r: -1 });
  });

  it('computes neighbors, distance and radius membership', () => {
    const n = hexNeighbors({ q: 0, r: 0 });
    expect(n).toHaveLength(6);
    expect(n.every((h) => hexDistance(h, { q: 0, r: 0 }) === 1)).toBe(true);
    expect(hexDistance({ q: 0, r: 0 }, { q: 2, r: -1 })).toBe(2);
    expect(hexDistance({ q: 1, r: 1 }, { q: -1, r: -1 })).toBe(4);
    expect(hexInRadius({ q: 3, r: -3 }, 3)).toBe(true);
    expect(hexInRadius({ q: 3, r: 1 }, 3)).toBe(false);
    expect(hexInRadius({ q: 0, r: 0 }, 0)).toBe(true);
  });

  it('positions hex centers on a proper pointy-top lattice', () => {
    const a = hexToPixel({ q: 0, r: 0 }, 1);
    const b = hexToPixel({ q: 1, r: 0 }, 1);
    const c = hexToPixel({ q: 0, r: 1 }, 1);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(Math.sqrt(3), 9);
    expect(Math.hypot(c.x - a.x, c.y - a.y)).toBeCloseTo(Math.sqrt(3), 9);
    expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeCloseTo(Math.sqrt(3), 9);
  });
});