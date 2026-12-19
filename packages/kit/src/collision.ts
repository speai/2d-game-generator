/** 2D collision & vector helpers shared by arcade templates (breakout / shooter / runner / fruit-merge). */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Axis-aligned rectangle; (x, y) is the top-left corner. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollisionHit {
  /** Unit normal pointing from the other shape towards the moving shape. */
  nx: number;
  ny: number;
  /** Overlap depth along the normal (always > 0). */
  depth: number;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function vecLength(x: number, y: number): number {
  return Math.hypot(x, y);
}

/** Unit vector; returns (0, 0) for a zero-length vector. */
export function normalizeVec(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function circlesOverlap(a: Circle, b: Circle): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const sum = a.r + b.r;
  return dx * dx + dy * dy < sum * sum;
}

/** Closest point on a rectangle to (x, y). */
export function closestPointOnRect(x: number, y: number, r: Rect): Vec2 {
  return { x: clamp(x, r.x, r.x + r.w), y: clamp(y, r.y, r.y + r.h) };
}

export function circleRectOverlap(c: Circle, r: Rect): boolean {
  const closest = closestPointOnRect(c.x, c.y, r);
  const dx = c.x - closest.x;
  const dy = c.y - closest.y;
  return dx * dx + dy * dy < c.r * c.r;
}

/**
 * Resolves a circle against a rectangle. Returns the push-out normal (from rect to
 * circle), penetration depth and contact point. Returns null when not overlapping.
 * Handles the "center inside the rect" case by pushing out through the nearest edge.
 */
export function resolveCircleRect(c: Circle, r: Rect): (CollisionHit & { cx: number; cy: number }) | null {
  const closest = closestPointOnRect(c.x, c.y, r);
  const dx = c.x - closest.x;
  const dy = c.y - closest.y;
  const distSq = dx * dx + dy * dy;

  if (distSq > 0 && distSq >= c.r * c.r) return null;

  if (distSq > 0) {
    const dist = Math.sqrt(distSq);
    return {
      nx: dx / dist,
      ny: dy / dist,
      depth: c.r - dist,
      cx: closest.x,
      cy: closest.y,
    };
  }

  // Center is inside the rect: pick the nearest of the four edges.
  const left = c.x - r.x;
  const right = r.x + r.w - c.x;
  const top = c.y - r.y;
  const bottom = r.y + r.h - c.y;
  const min = Math.min(left, right, top, bottom);
  if (min === left) return { nx: -1, ny: 0, depth: left + c.r, cx: r.x, cy: c.y };
  if (min === right) return { nx: 1, ny: 0, depth: right + c.r, cx: r.x + r.w, cy: c.y };
  if (min === top) return { nx: 0, ny: -1, depth: top + c.r, cx: c.x, cy: r.y };
  return { nx: 0, ny: 1, depth: bottom + c.r, cx: c.x, cy: r.y + r.h };
}

/** Resolves two overlapping circles. Normal points from `b` towards `a`. */
export function resolveCircles(a: Circle, b: Circle): (CollisionHit & { overlap: number }) | null {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const sum = a.r + b.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= sum * sum) return null;
  if (distSq === 0) {
    return { nx: 0, ny: -1, depth: sum, overlap: sum };
  }
  const dist = Math.sqrt(distSq);
  return { nx: dx / dist, ny: dy / dist, depth: sum - dist, overlap: sum - dist };
}

/** Reflects a velocity vector about a unit normal: v' = v - (1 + restitution)(v·n)n. */
export function bounceVelocity(v: Vec2, n: Vec2, restitution = 0.8): Vec2 {
  const dot = v.x * n.x + v.y * n.y;
  const factor = (1 + restitution) * dot;
  return { x: v.x - factor * n.x, y: v.y - factor * n.y };
}

/** Pushes a circle out of a rect by mutating its position; returns the hit or null. */
export function separateCircleRect(c: Circle, r: Rect): CollisionHit | null {
  const hit = resolveCircleRect(c, r);
  if (!hit) return null;
  c.x += hit.nx * hit.depth;
  c.y += hit.ny * hit.depth;
  return { nx: hit.nx, ny: hit.ny, depth: hit.depth };
}

/** Pushes two circles apart equally (mutates both); returns the hit or null. */
export function separateCircles(a: Circle, b: Circle): CollisionHit | null {
  const hit = resolveCircles(a, b);
  if (!hit) return null;
  const push = hit.depth / 2;
  a.x += hit.nx * push;
  a.y += hit.ny * push;
  b.x -= hit.nx * push;
  b.y -= hit.ny * push;
  return { nx: hit.nx, ny: hit.ny, depth: hit.depth };
}

/**
 * Swept circle vs rect (continuous, no tunneling): expands the rect by the circle
 * radius and intersects the movement ray against that box. Returns the entry
 * normal (from rect towards circle) when the circle hits during `dtMs`.
 */
export function sweepCircleRect(c: Circle, vx: number, vy: number, dtMs: number, r: Rect): CollisionHit | null {
  const existing = resolveCircleRect(c, r);
  if (existing) return { nx: existing.nx, ny: existing.ny, depth: existing.depth };

  const dx = vx * dtMs;
  const dy = vy * dtMs;
  const minX = r.x - c.r;
  const maxX = r.x + r.w + c.r;
  const minY = r.y - c.r;
  const maxY = r.y + r.h + c.r;

  let tMin = 0;
  let tMax = 1;
  let nx = 0;
  let ny = 0;

  if (Math.abs(dx) < 1e-9) {
    if (c.x < minX || c.x > maxX) return null;
  } else {
    let t1 = (minX - c.x) / dx;
    let t2 = (maxX - c.x) / dx;
    let normalX = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      normalX = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = normalX;
      ny = 0;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-9) {
    if (c.y < minY || c.y > maxY) return null;
  } else {
    let t1 = (minY - c.y) / dy;
    let t2 = (maxY - c.y) / dy;
    let normalY = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      normalY = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = 0;
      ny = normalY;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (tMin <= 0 || tMin > 1) return null;

  // Recompute the normal from the contact geometry (handles corner hits cleanly).
  const hx = c.x + dx * tMin;
  const hy = c.y + dy * tMin;
  const closest = closestPointOnRect(hx, hy, r);
  const ox = hx - closest.x;
  const oy = hy - closest.y;
  const len = Math.hypot(ox, oy);
  if (len > 1e-6) {
    nx = ox / len;
    ny = oy / len;
  }
  return { nx, ny, depth: 0 };
}