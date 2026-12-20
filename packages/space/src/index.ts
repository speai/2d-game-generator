/**
 * @games/space — 2D 几何 / 正交网格 / 六向轴向坐标共用原语
 *
 * 纯函数、零第三方依赖、不触碰 DOM。供七巧板、划线消除、数字搭桥、
 * 六边形拼盘等空间与图形类内核及模板复用。
 */

export interface Point {
  x: number;
  y: number;
}

export interface OrthoPos {
  r: number;
  c: number;
}

export interface Hex {
  q: number;
  r: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export const EPS = 1e-6;
export const TAU = Math.PI * 2;

/** 角度归一化到 [0, 2π)。 */
export function normalizeAngle(angle: number): number {
  const t = angle % TAU;
  return t < 0 ? t + TAU : t;
}

/** 将弧度吸附到最近的 stepRad 整数倍；超出 toleranceRad 则保持原值。 */
export function snapAngle(angle: number, stepRad = Math.PI / 4, toleranceRad = 0.2): number {
  const step = stepRad > EPS ? stepRad : Math.PI / 4;
  const nearest = Math.round(angle / step) * step;
  return Math.abs(angle - nearest) <= toleranceRad ? nearest : angle;
}

export function translatePoints(points: readonly Point[], dx: number, dy: number): Point[] {
  return points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

export function rotatePoint(p: Point, angle: number, origin: Point = { x: 0, y: 0 }): Point {
  if (Math.abs(angle) <= EPS) return { x: p.x, y: p.y };
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return {
    x: origin.x + dx * c - dy * s,
    y: origin.y + dx * s + dy * c,
  };
}

export function rotatePoints(points: readonly Point[], angle: number, origin: Point = { x: 0, y: 0 }): Point[] {
  return points.map((p) => rotatePoint(p, angle, origin));
}

/** 镜像：axis='x' 关于 x 轴翻转（y 取反），axis='y' 关于 y 轴翻转（x 取反）。 */
export function reflectPoints(points: readonly Point[], axis: 'x' | 'y' = 'x'): Point[] {
  return points.map((p) => (axis === 'x' ? { x: p.x, y: -p.y } : { x: -p.x, y: p.y }));
}

export function boundsOf(points: readonly Point[]): Bounds {
  if (!points.length) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, cx: 0, cy: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/** 有向鞋带面积（逆时针为正，取决于坐标系朝向）。 */
export function signedPolygonArea(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function polygonArea(points: readonly Point[]): number {
  return Math.abs(signedPolygonArea(points));
}

/** 多边形顶点平均值（面积质心在多边形游戏里非必需，统一用顶点均值稳定可预期）。 */
export function polygonCentroid(points: readonly Point[]): Point {
  if (!points.length) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

export function pointOnSegment(p: Point, a: Point, b: Point, eps = EPS): boolean {
  const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  if (Math.abs(cross) > eps * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))) return false;
  return (
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

/** 射线法判断点是否在多边形内；边界视为在内。 */
export function pointInPolygon(p: Point, points: readonly Point[]): boolean {
  if (points.length < 3) return false;
  for (let i = 0; i < points.length; i++) {
    if (pointOnSegment(p, points[i], points[(i + 1) % points.length])) return true;
  }
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    const crosses = (a.y > p.y) !== (b.y > p.y);
    if (crosses && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function project(points: readonly Point[], ax: number, ay: number): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return [min, max];
}

/** 凸多边形 SAT 相交测试：仅共享边/顶点不算重叠，必须有正面积交叠。 */
export function polygonsOverlap(a: readonly Point[], b: readonly Point[], eps = EPS): boolean {
  if (a.length < 3 || b.length < 3) return false;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const nx = -(q.y - p.y);
      const ny = q.x - p.x;
      if (Math.abs(nx) + Math.abs(ny) <= eps) continue;
      const [a0, a1] = project(a, nx, ny);
      const [b0, b1] = project(b, nx, ny);
      if (Math.min(a1, b1) - Math.max(a0, b0) <= eps) return false;
    }
  }
  return true;
}

/** 无序顶点集合是否一致（允许起点顺序不同，用于拼图吸附目标校验）。 */
export function polygonEquals(a: readonly Point[], b: readonly Point[], eps = 1e-4): boolean {
  if (a.length !== b.length) return false;
  const used = new Array<boolean>(b.length).fill(false);
  for (const p of a) {
    let found = -1;
    for (let i = 0; i < b.length; i++) {
      if (used[i]) continue;
      if (Math.hypot(p.x - b[i].x, p.y - b[i].y) <= eps) {
        found = i;
        break;
      }
    }
    if (found < 0) return false;
    used[found] = true;
  }
  return true;
}

/** 正交网格的四邻格（上下左右，越界剔除）。 */
export function orthoNeighbors(pos: OrthoPos, cols: number, rows: number): OrthoPos[] {
  const out: OrthoPos[] = [];
  if (pos.r > 0) out.push({ r: pos.r - 1, c: pos.c });
  if (pos.r + 1 < rows) out.push({ r: pos.r + 1, c: pos.c });
  if (pos.c > 0) out.push({ r: pos.r, c: pos.c - 1 });
  if (pos.c + 1 < cols) out.push({ r: pos.r, c: pos.c + 1 });
  return out;
}

export function orthoAdjacent(a: OrthoPos, b: OrthoPos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

/**
 * 两条轴对齐线段是否在内部正交穿越（不含共享端点/共线相接）。
 * 用于数字搭桥中禁止横竖桥交叉。
 */
export function orthoSegmentsCross(a1: OrthoPos, a2: OrthoPos, b1: OrthoPos, b2: OrthoPos): boolean {
  const aHorizontal = a1.r === a2.r;
  const aVertical = a1.c === a2.c;
  const bHorizontal = b1.r === b2.r;
  const bVertical = b1.c === b2.c;
  if (aHorizontal && bVertical) {
    const r = a1.r;
    const c = b1.c;
    const cMin = Math.min(a1.c, a2.c);
    const cMax = Math.max(a1.c, a2.c);
    const rMin = Math.min(b1.r, b2.r);
    const rMax = Math.max(b1.r, b2.r);
    return c > cMin && c < cMax && r > rMin && r < rMax;
  }
  if (aVertical && bHorizontal) {
    return orthoSegmentsCross(b1, b2, a1, a2);
  }
  return false;
}

// ───────────────────────── 六向轴向坐标（pointy-top） ─────────────────────────

export const HEX_DIRS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function hexFromKey(key: string): Hex | null {
  const m = /^(-?\d+),(-?\d+)$/.exec(key);
  if (!m) return null;
  return { q: Number(m[1]), r: Number(m[2]) };
}

export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function hexNeighbors(hex: Hex): Hex[] {
  return HEX_DIRS.map((d) => ({ q: hex.q + d.q, r: hex.r + d.r }));
}

/** 轴向坐标转像素中心（pointy-top 尖顶朝上）。 */
export function hexToPixel(hex: Hex, size = 1): Point {
  return {
    x: size * Math.sqrt(3) * (hex.q + hex.r / 2),
    y: size * 1.5 * hex.r,
  };
}

export function hexRound(q: number, r: number): Hex {
  let x = q;
  let z = r;
  let y = -x - z;
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { q: rx === 0 ? 0 : rx, r: rz === 0 ? 0 : rz };
}

/** 像素坐标反算轴向格（四舍五入到最近格）。 */
export function pixelToHex(p: Point, size = 1): Hex {
  const s = size > EPS ? size : 1;
  const q = ((Math.sqrt(3) / 3) * p.x - (1 / 3) * p.y) / s;
  const r = ((2 / 3) * p.y) / s;
  return hexRound(q, r);
}

/** 是否位于半径 radius 的六边形棋盘内（轴向 |q|,|r|,|q+r| ≤ radius）。 */
export function hexInRadius(hex: Hex, radius: number): boolean {
  return Math.abs(hex.q) <= radius && Math.abs(hex.r) <= radius && Math.abs(hex.q + hex.r) <= radius;
}