import { resolveCircles, clamp } from '@games/kit';
import type {
  BallisticVelocity,
  BodySpec,
  Bounds,
  CircleBody,
  CircleCollisionEvent,
  PhysicsWorld,
  PredictOptions,
  Projectile,
  ProjectileSpec,
  SegmentBody,
  SegmentHit,
  SegmentHitEvent,
  SegmentSpec,
  TrajectoryPoint,
  WallEvent,
  WorldOptions,
  WorldStepResult,
} from './types';

/** Contact speeds below this are treated as resting (px/s) to keep stacks calm. */
const REST_SPEED = 42;
const POSITION_SLOP = 0.05;
const POSITION_PERCENT = 0.8;

export function normalizeBounds(left: number, top: number, right: number, bottom: number): Bounds {
  return {
    left: Math.min(left, right),
    top: Math.min(top, bottom),
    right: Math.max(left, right),
    bottom: Math.max(top, bottom),
  };
}

export function createWorld(bounds: Bounds, options: WorldOptions = {}): PhysicsWorld {
  return {
    bounds: { ...bounds },
    gravity: options.gravity ?? 1800,
    gravityX: Number.isFinite(options.gravityX) ? (options.gravityX as number) : 0,
    restitution: options.restitution ?? 0.18,
    wallRestitution: options.wallRestitution ?? options.restitution ?? 0.35,
    damping: Math.max(0, options.damping ?? 0),
    iterations: Math.max(1, Math.floor(options.iterations ?? 4)),
    bodies: [],
    segments: [],
  };
}

let nextSegmentId = 1;

/** Add a static line/capsule collider (pin, ramp, cup wall). Segments never move. */
export function addSegment(world: PhysicsWorld, spec: SegmentSpec): SegmentBody {
  const seg: SegmentBody = {
    id: nextSegmentId++,
    x1: spec.x1,
    y1: spec.y1,
    x2: spec.x2,
    y2: spec.y2,
    r: Math.max(0, spec.r ?? 0),
    restitution: spec.restitution ?? world.restitution,
    tag: spec.tag ?? '',
  };
  world.segments.push(seg);
  return seg;
}

export function removeSegment(world: PhysicsWorld, segmentId: number): boolean {
  const idx = world.segments.findIndex((s) => s.id === segmentId);
  if (idx < 0) return false;
  world.segments.splice(idx, 1);
  return true;
}

export function clearSegments(world: PhysicsWorld): void {
  world.segments.length = 0;
}

let nextBodyId = 1;

export function addBody(world: PhysicsWorld, spec: BodySpec): CircleBody {
  const fixed = spec.fixed === true;
  const mass = spec.mass && spec.mass > 0 ? spec.mass : 1;
  const body: CircleBody = {
    id: nextBodyId++,
    x: spec.x,
    y: spec.y,
    vx: fixed ? 0 : (spec.vx ?? 0),
    vy: fixed ? 0 : (spec.vy ?? 0),
    r: Math.max(0.5, spec.r),
    mass,
    invMass: fixed ? 0 : 1 / mass,
    restitution: spec.restitution ?? world.restitution,
    onGround: false,
    fixed,
    tag: spec.tag ?? '',
  };
  world.bodies.push(body);
  return body;
}

export function clearBodies(world: PhysicsWorld): void {
  world.bodies.length = 0;
}

function resolveWall(
  body: CircleBody,
  bounds: Bounds,
  wallRestitution: number,
  events: WallEvent[],
): void {
  if (body.fixed || body.invMass <= 0) return;
  if (body.x - body.r < bounds.left) {
    body.x = bounds.left + body.r;
    if (body.vx < 0) {
      if (-body.vx > REST_SPEED) events.push({ id: body.id, side: 'left', impact: -body.vx, x: bounds.left, y: body.y });
      body.vx = -body.vx * wallRestitution;
    }
  } else if (body.x + body.r > bounds.right) {
    body.x = bounds.right - body.r;
    if (body.vx > 0) {
      if (body.vx > REST_SPEED) events.push({ id: body.id, side: 'right', impact: body.vx, x: bounds.right, y: body.y });
      body.vx = -body.vx * wallRestitution;
    }
  }

  if (body.y - body.r < bounds.top) {
    body.y = bounds.top + body.r;
    if (body.vy < 0) {
      if (-body.vy > REST_SPEED) events.push({ id: body.id, side: 'top', impact: -body.vy, x: body.x, y: bounds.top });
      body.vy = -body.vy * wallRestitution;
    }
  } else if (body.y + body.r > bounds.bottom) {
    body.y = bounds.bottom - body.r;
    if (body.vy > 0) {
      if (body.vy > REST_SPEED) events.push({ id: body.id, side: 'bottom', impact: body.vy, x: body.x, y: bounds.bottom });
      body.vy = -body.vy * (body.restitution <= 0.02 ? 0 : Math.min(body.restitution, wallRestitution));
      if (Math.abs(body.vy) < REST_SPEED) body.vy = 0;
    }
    // Ground friction keeps stacks from sliding forever.
    body.vx *= Math.max(0, 1 - 6 * (1 / 60));
    if (Math.abs(body.vy) < REST_SPEED) body.onGround = true;
  }
}

function resolvePair(
  a: CircleBody,
  b: CircleBody,
  collisions: CircleCollisionEvent[],
): void {
  const hit = resolveCircles(a, b);
  if (!hit) return;

  const invSum = a.invMass + b.invMass;
  if (invSum <= 0) return;

  // Positional correction.
  const push = Math.max(0, hit.depth - POSITION_SLOP) * POSITION_PERCENT;
  if (push > 0) {
    a.x += hit.nx * push * (a.invMass / invSum);
    a.y += hit.ny * push * (a.invMass / invSum);
    b.x -= hit.nx * push * (b.invMass / invSum);
    b.y -= hit.ny * push * (b.invMass / invSum);
  }

  // Normal impulse. Normal points from b towards a.
  const rvx = a.vx - b.vx;
  const rvy = a.vy - b.vy;
  const velAlongNormal = rvx * hit.nx + rvy * hit.ny;
  if (velAlongNormal >= 0) return;

  const impact = -velAlongNormal;
  const restitution = impact < REST_SPEED ? 0 : Math.min(a.restitution, b.restitution);
  const j = (-(1 + restitution) * velAlongNormal) / invSum;
  a.vx += j * hit.nx * a.invMass;
  a.vy += j * hit.ny * a.invMass;
  b.vx -= j * hit.nx * b.invMass;
  b.vy -= j * hit.ny * b.invMass;

  const cx = a.x - hit.nx * a.r;
  const cy = a.y - hit.ny * a.r;
  collisions.push({ a: a.id, b: b.id, impact, x: cx, y: cy });
}

function resolveSegment(body: CircleBody, seg: SegmentBody, events: SegmentHitEvent[]): void {
  if (body.fixed || body.invMass <= 0) return;
  const cp = closestPointOnSegment(body.x, body.y, seg.x1, seg.y1, seg.x2, seg.y2);
  let dx = body.x - cp.x;
  let dy = body.y - cp.y;
  const minDist = body.r + seg.r;
  let dist = Math.hypot(dx, dy);
  if (dist >= minDist) return;
  if (dist < 1e-6) {
    const sx = seg.x2 - seg.x1;
    const sy = seg.y2 - seg.y1;
    const len = Math.hypot(sx, sy) || 1;
    dx = -sy / len;
    dy = sx / len;
    if (dy > 0) {
      dx = -dx;
      dy = -dy;
    }
    dist = 1;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const push = minDist - dist;
  body.x += nx * push;
  body.y += ny * push;
  const vn = body.vx * nx + body.vy * ny;
  if (vn >= 0) {
    if (ny < -0.55) body.onGround = true;
    return;
  }
  const impact = -vn;
  const restitution = impact < REST_SPEED ? 0 : Math.min(body.restitution, seg.restitution);
  body.vx -= (1 + restitution) * vn * nx;
  body.vy -= (1 + restitution) * vn * ny;
  if (ny < -0.55) body.onGround = true;
  if (impact > REST_SPEED) {
    events.push({ id: body.id, segmentId: seg.id, impact, x: cp.x, y: cp.y, nx, ny });
  }
}

/**
 * Advances the world by `dt` seconds using semi-implicit Euler and a few
 * position/impulse relaxation iterations. Deterministic for a fixed body order.
 */
export function stepWorld(world: PhysicsWorld, dt: number): WorldStepResult {
  const result: WorldStepResult = { wallHits: [], collisions: [], segmentHits: [] };
  if (!(dt > 0)) return result;
  const step = Math.min(dt, 0.05);
  const drag = world.damping > 0 ? 1 / (1 + world.damping * step) : 1;

  for (const b of world.bodies) {
    b.onGround = false;
    if (b.fixed || b.invMass <= 0) continue;
    b.vy += world.gravity * step;
    b.vx += world.gravityX * step;
    b.vx *= drag;
    b.vy *= drag;
    b.x += b.vx * step;
    b.y += b.vy * step;
  }

  for (let iter = 0; iter < world.iterations; iter++) {
    for (let i = 0; i < world.bodies.length; i++) {
      const a = world.bodies[i] as CircleBody;
      for (let j = i + 1; j < world.bodies.length; j++) {
        resolvePair(a, world.bodies[j] as CircleBody, iter === 0 ? result.collisions : []);
      }
    }
    for (const b of world.bodies) resolveWall(b, world.bounds, world.wallRestitution, iter === 0 ? result.wallHits : []);
    for (const seg of world.segments) {
      for (const b of world.bodies) resolveSegment(b, seg, iter === 0 ? result.segmentHits : []);
    }
  }

  return result;
}

/** Creates a gravity-driven projectile (units: px, seconds). */
export function createProjectile(spec: ProjectileSpec): Projectile {
  return {
    x: spec.x,
    y: spec.y,
    vx: spec.vx,
    vy: spec.vy,
    r: spec.r ?? 6,
    gravity: spec.gravity ?? 1600,
    age: 0,
  };
}

/** Advances a projectile one step in place and returns it. */
export function stepProjectile(p: Projectile, dt: number): Projectile {
  const step = Math.max(0, Math.min(dt, 0.05));
  // Closed-form kinematic step so multi-step motion matches ballisticPoint exactly.
  p.x += p.vx * step;
  p.y += p.vy * step + 0.5 * p.gravity * step * step;
  p.vy += p.gravity * step;
  p.age += step;
  return p;
}

/** Exact ballistic position at time t (seconds). */
export function ballisticPoint(x0: number, y0: number, vx: number, vy: number, gravity: number, t: number): { x: number; y: number } {
  return {
    x: x0 + vx * t,
    y: y0 + vy * t + 0.5 * gravity * t * t,
  };
}

/** Samples a projectile arc; stops early when the bounds are left. */
export function predictTrajectory(spec: ProjectileSpec, options: PredictOptions = {}): TrajectoryPoint[] {
  const steps = Math.max(1, Math.floor(options.steps ?? 32));
  const dt = options.dt ?? 0.05;
  const p = createProjectile(spec);
  const out: TrajectoryPoint[] = [{ x: p.x, y: p.y, t: 0 }];
  for (let i = 1; i <= steps; i++) {
    stepProjectile(p, dt);
    const b = options.bounds;
    if (b && (p.x < b.left - p.r || p.x > b.right + p.r || p.y < b.top - p.r || p.y > b.bottom + p.r)) break;
    out.push({ x: p.x, y: p.y, t: p.age });
  }
  return out;
}

/**
 * Solves the initial velocity needed to travel from `(fromX, fromY)` to
 * `(toX, toY)` in `flightTime` seconds under constant `gravity`.
 */
export function solveBallisticVelocity(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  gravity: number,
  flightTime: number,
): BallisticVelocity {
  const t = Math.max(0.001, flightTime);
  return {
    vx: (toX - fromX) / t,
    vy: (toY - fromY - 0.5 * gravity * t * t) / t,
  };
}

/** Shortest distance from a point to a segment, plus the closest point. */
export function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number; t: number; distance: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const x = x1 + dx * t;
  const y = y1 + dy * t;
  return { x, y, t, distance: Math.hypot(px - x, py - y) };
}

/** Segment vs circle intersection (segment endpoints in world pixels). */
export function segmentCircleHit(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  circle: { x: number; y: number; r: number },
): SegmentHit {
  const closest = closestPointOnSegment(circle.x, circle.y, x1, y1, x2, y2);
  return {
    hit: closest.distance <= circle.r,
    t: closest.t,
    x: closest.x,
    y: closest.y,
    distance: closest.distance,
  };
}

/** Segment vs axis-aligned rect (slab test). */
export function segmentRectHit(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: { x: number; y: number; w: number; h: number },
): { hit: boolean; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;
  const axes: Array<[number, number, number, number]> = [
    [x1, dx, rect.x, rect.x + rect.w],
    [y1, dy, rect.y, rect.y + rect.h],
  ];
  for (const [origin, delta, min, max] of axes) {
    if (Math.abs(delta) < 1e-9) {
      if (origin < min || origin > max) return { hit: false, t: 0 };
      continue;
    }
    let t1 = (min - origin) / delta;
    let t2 = (max - origin) / delta;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return { hit: false, t: 0 };
  }
  return { hit: true, t: tMin };
}
// ---------------------------------------------------------------------------
// Polyline helpers (0.32.0)
// Shared by drawing-physics and any template that turns a stroke into colliders.
// ---------------------------------------------------------------------------

export interface PolylinePoint {
  x: number;
  y: number;
}

/** Total Euclidean length of a polyline; non-finite points are ignored safely. */
export function polylineLength(points: readonly PolylinePoint[]): number {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  let px = points[0]!.x;
  let py = points[0]!.y;
  if (!Number.isFinite(px) || !Number.isFinite(py)) return 0;
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i]!;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    total += Math.hypot(p.x - px, p.y - py);
    px = p.x;
    py = p.y;
  }
  return total;
}

/**
 * Trims a polyline to at most `maxLength` world units from its start.
 * Always returns a fresh array with at least the first valid point; interpolates the cut end.
 */
export function trimPolyline(points: readonly PolylinePoint[], maxLength: number): PolylinePoint[] {
  if (!Array.isArray(points)) return [];
  const valid: PolylinePoint[] = [];
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = valid[valid.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1e-6) continue;
    valid.push({ x: p.x, y: p.y });
  }
  if (valid.length === 0) return [];
  if (valid.length === 1) return valid;
  const budget = Number.isFinite(maxLength) ? Math.max(0, maxLength) : Number.POSITIVE_INFINITY;
  if (budget <= 0) return [valid[0]!];
  const out: PolylinePoint[] = [valid[0]!];
  let used = 0;
  for (let i = 1; i < valid.length; i += 1) {
    const a = out[out.length - 1]!;
    const b = valid[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (used + seg <= budget + 1e-9) {
      out.push(b);
      used += seg;
      continue;
    }
    const remain = budget - used;
    if (remain > 1e-6 && seg > 1e-9) {
      const t = remain / seg;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    break;
  }
  return out;
}

/**
 * Ramer–Douglas–Peucker simplification: drops points that stay within
 * `tolerance` world units of the chord between kept neighbours.
 * Touch/finger strokes arrive with points every few pixels; colliding against
 * dozens of tiny overlapping capsules adds extra contact pushes and makes the
 * ball overshoot. Simplifying the collider polyline keeps its shape while
 * letting physics behave like the authored two-point reference ramp.
 */
export function simplifyPolyline(points: readonly PolylinePoint[], tolerance = 1): PolylinePoint[] {
  if (!Array.isArray(points)) return [];
  const valid: PolylinePoint[] = [];
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = valid[valid.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1e-6) continue;
    valid.push({ x: p.x, y: p.y });
  }
  if (valid.length <= 2) return valid;
  const eps = Number.isFinite(tolerance) ? Math.max(0, tolerance) : 0;
  if (eps <= 0) return valid;
  const keep = new Uint8Array(valid.length);
  keep[0] = 1;
  keep[valid.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, valid.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    if (b <= a + 1) continue;
    const pa = valid[a]!;
    const pb = valid[b]!;
    let maxDist = -1;
    let maxIndex = -1;
    for (let i = a + 1; i < b; i += 1) {
      const d = closestPointOnSegment(valid[i]!.x, valid[i]!.y, pa.x, pa.y, pb.x, pb.y).distance;
      if (d > maxDist) {
        maxDist = d;
        maxIndex = i;
      }
    }
    if (maxIndex >= 0 && maxDist > eps) {
      keep[maxIndex] = 1;
      stack.push([a, maxIndex], [maxIndex, b]);
    }
  }
  return valid.filter((_, i) => keep[i] === 1);
}

/**
 * Adds one static capsule segment per consecutive polyline edge.
 * Duplicate points are skipped; returns the created segments in order.
 */
export function addPolyline(
  world: PhysicsWorld,
  points: readonly PolylinePoint[],
  options: { r?: number; restitution?: number; tag?: string } = {},
): SegmentBody[] {
  const created: SegmentBody[] = [];
  if (!Array.isArray(points) || points.length < 2) return created;
  const r = options.r ?? 2;
  const restitution = options.restitution;
  const tag = options.tag ?? 'polyline';
  let prev: PolylinePoint | null = null;
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (!prev) {
      prev = p;
      continue;
    }
    if (Math.hypot(p.x - prev.x, p.y - prev.y) < 1e-4) continue;
    created.push(addSegment(world, { x1: prev.x, y1: prev.y, x2: p.x, y2: p.y, r, restitution, tag }));
    prev = p;
  }
  return created;
}
