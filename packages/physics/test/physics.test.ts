import { describe, expect, it } from 'vitest';
import {
  addBody,
  addPolyline,
  addSegment,
  ballisticPoint,
  clearSegments,
  polylineLength,
  simplifyPolyline,
  trimPolyline,
  closestPointOnSegment,
  createProjectile,
  removeSegment,
  createWorld,
  normalizeBounds,
  predictTrajectory,
  segmentCircleHit,
  segmentRectHit,
  solveBallisticVelocity,
  stepProjectile,
  stepWorld,
  type Bounds,
} from '../src/index';

const BOUNDS: Bounds = { left: 0, top: 0, right: 360, bottom: 640 };

describe('@games/physics', () => {
  it('normalizeBounds orders swapped corners', () => {
    expect(normalizeBounds(100, 200, 0, 50)).toEqual({ left: 0, top: 50, right: 100, bottom: 200 });
  });

  it('free fall integrates semi-implicit Euler under gravity', () => {
    const world = createWorld(BOUNDS, { gravity: 1000 });
    const body = addBody(world, { x: 180, y: 100, r: 10 });
    stepWorld(world, 0.05);
    expect(body.vy).toBeCloseTo(50, 5);
    expect(body.y).toBeCloseTo(102.5, 5);
    expect(body.onGround).toBe(false);
  });

  it('a body resting on the floor stays onGround and does not sink', () => {
    const world = createWorld(BOUNDS, { gravity: 1800, restitution: 0.1 });
    const body = addBody(world, { x: 180, y: 630, r: 10 });
    for (let i = 0; i < 120; i++) stepWorld(world, 1 / 60);
    expect(body.y).toBeLessThanOrEqual(BOUNDS.bottom - body.r + 0.01);
    expect(body.y).toBeCloseTo(BOUNDS.bottom - body.r, 0);
    expect(body.onGround).toBe(true);
    expect(Math.abs(body.vy)).toBeLessThan(1);
  });

  it('bounces off the floor with the configured restitution', () => {
    const world = createWorld(BOUNDS, { gravity: 1000, restitution: 0.5, wallRestitution: 0.5 });
    const body = addBody(world, { x: 180, y: 600, r: 10, vy: 900 });
    const res = stepWorld(world, 0.05);
    expect(res.wallHits.some((h) => h.side === 'bottom')).toBe(true);
    expect(body.vy).toBeLessThan(0);
    expect(body.vy).toBeGreaterThan(-950);
  });

  it('reflects and clamps a body at the left wall', () => {
    const world = createWorld(BOUNDS, { gravity: 0, wallRestitution: 0.6 });
    const body = addBody(world, { x: 12, y: 300, r: 10, vx: -200 });
    const res = stepWorld(world, 0.05);
    expect(body.x).toBeCloseTo(10, 5);
    expect(body.vx).toBeCloseTo(120, 5);
    expect(res.wallHits[0]?.side).toBe('left');
  });

  it('damping reduces velocity over time', () => {
    const world = createWorld(BOUNDS, { gravity: 0, damping: 2 });
    const body = addBody(world, { x: 100, y: 100, r: 10, vx: 300 });
    stepWorld(world, 0.1);
    expect(body.vx).toBeLessThan(300);
    expect(body.vx).toBeGreaterThan(200);
  });

  it('two equal circles colliding head-on swap velocities (elastic)', () => {
    const world = createWorld(BOUNDS, { gravity: 0, restitution: 0.99, wallRestitution: 0.99 });
    const a = addBody(world, { x: 100, y: 100, r: 10, vx: 200, restitution: 0.99 });
    const b = addBody(world, { x: 119, y: 100, r: 10, vx: 0, restitution: 0.99 });
    const res = stepWorld(world, 0.01);
    expect(res.collisions.length).toBeGreaterThan(0);
    expect(a.vx).toBeLessThan(50);
    expect(b.vx).toBeGreaterThan(150);
  });

  it('separates overlapping circles without exploding', () => {
    const world = createWorld(BOUNDS, { gravity: 0 });
    const a = addBody(world, { x: 100, y: 100, r: 10 });
    const b = addBody(world, { x: 105, y: 100, r: 10 });
    stepWorld(world, 1 / 60);
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    expect(dist).toBeGreaterThanOrEqual(19.5);
    expect(dist).toBeLessThan(21);
  });

  it('stacks three circles under gravity without tunneling', () => {
    const world = createWorld(BOUNDS, { gravity: 1800, restitution: 0.05, iterations: 8 });
    const bottom = addBody(world, { x: 180, y: 630, r: 15 });
    const mid = addBody(world, { x: 180, y: 570, r: 15 });
    const top = addBody(world, { x: 180, y: 510, r: 15 });
    for (let i = 0; i < 240; i++) stepWorld(world, 1 / 60);
    expect(bottom.y).toBeLessThanOrEqual(625.5);
    expect(mid.y).toBeLessThanOrEqual(595.5);
    expect(top.y).toBeLessThanOrEqual(565.5);
    expect(top.y).toBeLessThan(mid.y);
    expect(mid.y).toBeLessThan(bottom.y);
  });

  it('heavy body pushes light body more than the reverse', () => {
    const world = createWorld(BOUNDS, { gravity: 0, restitution: 0.8 });
    const heavy = addBody(world, { x: 100, y: 100, r: 12, vx: 200, mass: 4, restitution: 0.8 });
    const light = addBody(world, { x: 123, y: 100, r: 12, mass: 1, restitution: 0.8 });
    stepWorld(world, 0.005);
    expect(Math.abs(heavy.vx - 200)).toBeLessThan(Math.abs(light.vx - 200));
    expect(light.vx).toBeGreaterThan(200);
  });

  it('projectile follows the exact ballistic point', () => {
    const p = createProjectile({ x: 40, y: 80, vx: 120, vy: -300, gravity: 900 });
    stepProjectile(p, 0.05);
    stepProjectile(p, 0.05);
    const exact = ballisticPoint(40, 80, 120, -300, 900, 0.1);
    expect(p.x).toBeCloseTo(exact.x, 3);
    expect(p.y).toBeCloseTo(exact.y, 3);
    expect(p.age).toBeCloseTo(0.1, 6);
  });

  it('predictTrajectory returns points and stops at bounds', () => {
    const pts = predictTrajectory({ x: 50, y: 500, vx: 200, vy: -500, gravity: 1500 }, { steps: 40, dt: 0.05, bounds: BOUNDS });
    expect(pts.length).toBeGreaterThan(5);
    expect(pts[0]).toEqual({ x: 50, y: 500, t: 0 });
    const last = pts[pts.length - 1]!;
    expect(last.y).toBeLessThanOrEqual(BOUNDS.bottom + 6.01);
    expect(pts.length).toBeLessThanOrEqual(41);
  });

  it('solveBallisticVelocity hits the requested target', () => {
    const v = solveBallisticVelocity(50, 500, 300, 220, 1200, 1.1);
    const hit = ballisticPoint(50, 500, v.vx, v.vy, 1200, 1.1);
    expect(hit.x).toBeCloseTo(300, 5);
    expect(hit.y).toBeCloseTo(220, 5);
  });

  it('closestPointOnSegment clamps endpoints', () => {
    expect(closestPointOnSegment(-5, 0, 0, 0, 10, 0)).toMatchObject({ x: 0, y: 0, t: 0, distance: 5 });
    expect(closestPointOnSegment(15, 0, 0, 0, 10, 0)).toMatchObject({ x: 10, y: 0, t: 1, distance: 5 });
    expect(closestPointOnSegment(5, 3, 0, 0, 10, 0).distance).toBeCloseTo(3, 6);
  });

  it('segmentCircleHit detects crossing and misses', () => {
    const hit = segmentCircleHit(0, 50, 100, 50, { x: 50, y: 50, r: 10 });
    expect(hit.hit).toBe(true);
    expect(hit.t).toBeCloseTo(0.5, 5);
    const miss = segmentCircleHit(0, 0, 100, 0, { x: 50, y: 30, r: 10 });
    expect(miss.hit).toBe(false);
  });

  it('segmentRectHit handles crossing, miss and inside', () => {
    const rect = { x: 40, y: 40, w: 20, h: 20 };
    expect(segmentRectHit(0, 50, 100, 50, rect).hit).toBe(true);
    expect(segmentRectHit(0, 0, 100, 0, rect).hit).toBe(false);
    expect(segmentRectHit(45, 45, 55, 55, rect)).toEqual({ hit: true, t: 0 });
  });

  it('fixed bodies ignore gravity, walls and impulses', () => {
    const world = createWorld({ left: 0, top: 0, right: 200, bottom: 200 }, { gravity: 600 });
    const peg = addBody(world, { x: 100, y: 100, r: 20, fixed: true, restitution: 0.9, tag: 'bumper' });
    const ball = addBody(world, { x: 100, y: 40, r: 10, vy: 300, restitution: 0.9 });
    expect(peg.fixed).toBe(true);
    expect(peg.invMass).toBe(0);
    let bounced = false;
    for (let i = 0; i < 60; i++) {
      const res = stepWorld(world, 1 / 60);
      if (res.collisions.length > 0) bounced = true;
    }
    expect(bounced).toBe(true);
    expect(peg.x).toBe(100);
    expect(peg.y).toBe(100);
    expect(peg.vx).toBe(0);
    expect(peg.vy).toBe(0);
    expect(ball.y).toBeLessThan(100);
  });

  it('gravityX accelerates bodies sideways and respects damping', () => {
    const world = createWorld({ left: 0, top: 0, right: 400, bottom: 400 }, { gravity: 0, gravityX: 500 });
    const body = addBody(world, { x: 50, y: 50, r: 5 });
    expect(world.gravityX).toBe(500);
    stepWorld(world, 0.05);
    expect(body.vx).toBeCloseTo(25, 5);
    expect(body.x).toBeCloseTo(51.25, 5);
    expect(body.x).toBeGreaterThan(50);
    expect(body.vy).toBe(0);
  });

  it('supports a tilted board with a static bumper and zero base gravity', () => {
    const tiltWorld = createWorld({ left: 0, top: 0, right: 300, bottom: 300 }, { gravity: 0, gravityX: -400 });
    const ball = addBody(tiltWorld, { x: 150, y: 150, r: 8 });
    stepWorld(tiltWorld, 0.05);
    expect(ball.vx).toBeLessThan(0);
    const still = createWorld({ left: 0, top: 0, right: 300, bottom: 300 }, { gravity: 0, gravityX: 0, damping: 3 });
    const rest = addBody(still, { x: 150, y: 150, r: 8, vx: 120 });
    for (let i = 0; i < 120; i++) stepWorld(still, 1 / 60);
    expect(Math.abs(rest.vx)).toBeLessThan(15);
  });

  it('lets a ball rest on a static pin segment and emits a segment hit', () => {
    const world = createWorld({ left: 0, top: 0, right: 360, bottom: 520 }, { gravity: 1400, restitution: 0.1 });
    const pin = addSegment(world, { x1: 100, y1: 200, x2: 260, y2: 200, r: 3, tag: 'pin' });
    const ball = addBody(world, { x: 180, y: 150, r: 12, restitution: 0.1 });
    let hits = 0;
    for (let i = 0; i < 180; i++) {
      const res = stepWorld(world, 1 / 60);
      hits += res.segmentHits.filter((h) => h.segmentId === pin.id).length;
    }
    expect(ball.y).toBeLessThanOrEqual(200 - 12 - 3 + 0.6);
    expect(ball.y).toBeGreaterThan(180);
    expect(Math.abs(ball.vy)).toBeLessThan(40);
    expect(hits).toBeGreaterThan(0);
    expect(world.segments.length).toBe(1);
  });

  it('removes a pin segment so a resting ball falls through', () => {
    const world = createWorld({ left: 0, top: 0, right: 360, bottom: 520 }, { gravity: 1400, restitution: 0.1 });
    const pin = addSegment(world, { x1: 100, y1: 200, x2: 260, y2: 200, r: 3 });
    const ball = addBody(world, { x: 180, y: 170, r: 12, restitution: 0.1 });
    for (let i = 0; i < 60; i++) stepWorld(world, 1 / 60);
    const restingY = ball.y;
    expect(removeSegment(world, pin.id)).toBe(true);
    expect(removeSegment(world, pin.id)).toBe(false);
    for (let i = 0; i < 60; i++) stepWorld(world, 1 / 60);
    expect(ball.y).toBeGreaterThan(restingY + 30);
    clearSegments(world);
    expect(world.segments.length).toBe(0);
  });

  it('deflects a ball along an angled capsule segment', () => {
    const world = createWorld({ left: 0, top: 0, right: 360, bottom: 520 }, { gravity: 0, restitution: 0.1 });
    addSegment(world, { x1: 80, y1: 160, x2: 240, y2: 240, r: 4 });
    const ball = addBody(world, { x: 160, y: 180, r: 10, vx: 0, vy: 100, restitution: 0.1 });
    for (let i = 0; i < 40; i++) stepWorld(world, 1 / 60);
    expect(ball.vx).toBeGreaterThan(20);
    expect(ball.y).toBeLessThan(280);
  });

  it('measures and trims polylines with interpolation and invalid-point cleanup', () => {
    expect(polylineLength([])).toBe(0);
    expect(polylineLength([{ x: 0, y: 0 }])).toBe(0);
    expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }])).toBe(5);
    expect(polylineLength([{ x: Number.NaN, y: 0 }, { x: 3, y: 4 }])).toBe(0);
    const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
    const trimmed = trimPolyline(line, 15);
    expect(trimmed.length).toBe(3);
    expect(trimmed[2]!.x).toBeCloseTo(10, 6);
    expect(trimmed[2]!.y).toBeCloseTo(5, 6);
    expect(polylineLength(trimmed)).toBeCloseTo(15, 6);
    expect(trimPolyline(line, 0)).toEqual([{ x: 0, y: 0 }]);
    expect(trimPolyline([false as never, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 4, y: 5 }], 99)).toEqual([
      { x: 1, y: 1 },
      { x: 4, y: 5 },
    ]);
    expect(trimPolyline([], 10)).toEqual([]);
  });

  it('simplifyPolyline collapses dense collinear strokes and preserves real bends', () => {
    const dense: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= 40; i += 1) dense.push({ x: 24 + (196 * i) / 40, y: 310 + (70 * i) / 40 });
    expect(simplifyPolyline(dense, 1.2)).toEqual([{ x: 24, y: 310 }, { x: 220, y: 380 }]);
    expect(simplifyPolyline(dense, 0)).toHaveLength(41);
    const bent = [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 40 },
      { x: 100, y: 40 },
    ];
    const kept = simplifyPolyline(bent, 1.2);
    expect(kept).toEqual([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 40 }]);
    // A 0.8px wiggle stays inside tolerance, a 2.5px bump is kept.
    expect(simplifyPolyline([{ x: 0, y: 0 }, { x: 10, y: 0.8 }, { x: 20, y: 0 }], 1.2)).toHaveLength(2);
    expect(simplifyPolyline([{ x: 0, y: 0 }, { x: 10, y: 2.5 }, { x: 20, y: 0 }], 1.2)).toHaveLength(3);
    expect(simplifyPolyline([], 1)).toEqual([]);
    expect(simplifyPolyline([{ x: 1, y: 1 }, { x: 1, y: 1 }], 1)).toEqual([{ x: 1, y: 1 }]);
  });

  it('adds a polyline as chained capsule segments and skips duplicate or invalid points', () => {
    const world = createWorld({ left: 0, top: 0, right: 360, bottom: 520 }, { gravity: 0, restitution: 0.1 });
    const created = addPolyline(
      world,
      [{ x: 40, y: 100 }, { x: 40, y: 100 }, { x: 140, y: 120 }, { x: Number.NaN, y: 3 }, { x: 220, y: 160 }],
      { r: 4, tag: 'ink' },
    );
    expect(created.length).toBe(2);
    expect(world.segments.length).toBe(2);
    expect(world.segments.every((s) => s.tag === 'ink' && s.r === 4)).toBe(true);
    expect(addPolyline(world, [{ x: 1, y: 1 }])).toEqual([]);
    // A ball dropped on the first ink edge is deflected rather than passing through.
    const ball = addBody(world, { x: 90, y: 60, r: 8, vy: 120 });
    for (let i = 0; i < 60; i++) stepWorld(world, 1 / 60);
    expect(ball.y).toBeLessThan(160);
  });
});