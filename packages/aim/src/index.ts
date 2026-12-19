/**
 * @games/aim — shared aiming / launch interaction foundation for physics-sport templates.
 *
 * Pure math (vector drag mapping, ray casts, reflections, trajectories, keyboard stepping)
 * plus a small DOM gesture binder and Canvas 2D guide helpers. No runtime dependencies and
 * no module-level DOM access, so kernels and Node unit tests can import the math safely.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type AimMode = 'pull' | 'toward';

export interface AimVector {
  dirX: number;
  dirY: number;
  /** 0..1 launch strength derived from drag distance. */
  power: number;
  /** Raw drag distance in logical units. */
  distance: number;
  /** Direction angle in radians. */
  angle: number;
}

export interface RayHit {
  /** Distance along the unit ray direction. */
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export const TAU = Math.PI * 2;
export const AIM_KEY_ANGLE_STEP = Math.PI / 45; // 4 degrees
export const AIM_KEY_POWER_STEP = 0.06;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function normalize(x: number, y: number): Vec2 {
  const l = Math.hypot(x, y);
  if (l < 1e-9) return { x: 0, y: 0 };
  return { x: x / l, y: y / l };
}

export function wrapAngle(angle: number): number {
  let r = angle % TAU;
  if (r >= Math.PI) r -= TAU;
  if (r < -Math.PI) r += TAU;
  return r;
}

/**
 * Maps a drag delta (pointer minus anchor, logical units) to an aim vector.
 * `pull` is the slingshot gesture (aim opposite the drag); `toward` aims at the pointer.
 */
export function dragToAim(dx: number, dy: number, maxDrag = 120, mode: AimMode = 'pull'): AimVector {
  const distance = Math.hypot(dx, dy);
  const safeMax = Math.max(1, maxDrag);
  const power = clamp(distance / safeMax, 0, 1);
  if (distance < 1e-9) {
    return { dirX: 0, dirY: 0, power: 0, distance: 0, angle: 0 };
  }
  const sign = mode === 'pull' ? -1 : 1;
  const dirX = (dx / distance) * sign;
  const dirY = (dy / distance) * sign;
  return { dirX, dirY, power, distance, angle: Math.atan2(dirY, dirX) };
}

/** Builds an aim vector from an explicit direction (normalized here) and power. */
export function aimFromDir(dirX: number, dirY: number, power: number, maxDrag = 120): AimVector {
  const n = normalize(dirX, dirY);
  const p = clamp(power, 0, 1);
  return {
    dirX: n.x,
    dirY: n.y,
    power: p,
    distance: p * Math.max(1, maxDrag),
    angle: n.x === 0 && n.y === 0 ? 0 : Math.atan2(n.y, n.x),
  };
}

/** Rotates aim by `dAngle` and shifts power by `dPower`, clamped to 0..1. */
export function steerAim(aim: AimVector, dAngle: number, dPower: number): AimVector {
  const baseAngle = aim.dirX === 0 && aim.dirY === 0 ? -Math.PI / 2 : Math.atan2(aim.dirY, aim.dirX);
  const angle = wrapAngle(baseAngle + dAngle);
  const power = clamp(aim.power + dPower, 0, 1);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  return { dirX, dirY, power, distance: power * 120, angle };
}

export interface AimStepper {
  aim: AimVector;
  /** Applies an arrow/WASD key; returns true when the key was consumed. */
  nudge(key: string): boolean;
}

export function createAimStepper(
  initial: { dirX?: number; dirY?: number; power?: number } = {},
  opts: { angleStep?: number; powerStep?: number } = {},
): AimStepper {
  const angleStep = opts.angleStep ?? AIM_KEY_ANGLE_STEP;
  const powerStep = opts.powerStep ?? AIM_KEY_POWER_STEP;
  const stepper: AimStepper = {
    aim: aimFromDir(initial.dirX ?? 0, initial.dirY ?? -1, initial.power ?? 0.7),
    nudge(key: string): boolean {
      const k = key.length === 1 ? key.toLowerCase() : key;
      if (k === 'ArrowLeft' || k === 'a') {
        stepper.aim = steerAim(stepper.aim, -angleStep, 0);
        return true;
      }
      if (k === 'ArrowRight' || k === 'd') {
        stepper.aim = steerAim(stepper.aim, angleStep, 0);
        return true;
      }
      if (k === 'ArrowUp' || k === 'w') {
        stepper.aim = steerAim(stepper.aim, 0, powerStep);
        return true;
      }
      if (k === 'ArrowDown' || k === 's') {
        stepper.aim = steerAim(stepper.aim, 0, -powerStep);
        return true;
      }
      return false;
    },
  };
  return stepper;
}

/** Triangle-wave power 0→1→0 for charge-release meters. */
export function chargePower(elapsedMs: number, cycleMs: number): number {
  if (!(cycleMs > 0)) return 0;
  const t = (((elapsedMs % cycleMs) + cycleMs) % cycleMs) / cycleMs;
  return t < 0.5 ? t * 2 : (1 - t) * 2;
}

export interface TrajectoryOptions {
  vx: number;
  vy: number;
  gravity?: number;
  ax?: number;
  ay?: number;
  steps?: number;
  dt?: number;
  bounds?: { left: number; top: number; right: number; bottom: number };
  stopAt?: (p: Vec2) => boolean;
}

export interface TrajectoryPoint extends Vec2 {
  t: number;
}

/** Samples a kinematic trajectory (constant accelerations) in logical units; t in seconds. */
export function trajectoryPoints(x0: number, y0: number, opts: TrajectoryOptions): TrajectoryPoint[] {
  const steps = Math.max(1, Math.floor(opts.steps ?? 24));
  const dt = Math.max(1e-4, opts.dt ?? 0.05);
  const ax = opts.ax ?? 0;
  const ay = (opts.ay ?? 0) + (opts.gravity ?? 0);
  let x = x0;
  let y = y0;
  let vx = opts.vx;
  let vy = opts.vy;
  const out: TrajectoryPoint[] = [{ x, y, t: 0 }];
  for (let i = 1; i <= steps; i++) {
    x += vx * dt + 0.5 * ax * dt * dt;
    y += vy * dt + 0.5 * ay * dt * dt;
    vx += ax * dt;
    vy += ay * dt;
    const pt: TrajectoryPoint = { x, y, t: i * dt };
    out.push(pt);
    if (opts.bounds) {
      const b = opts.bounds;
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) break;
    }
    if (opts.stopAt?.(pt)) break;
  }
  return out;
}

/** Ray (unit-normalized inside) vs circle; returns the nearest forward hit, or t=0 when starting inside. */
export function rayCircle(ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number): RayHit | null {
  const d = normalize(dx, dy);
  if (d.x === 0 && d.y === 0) return null;
  const fx = ox - cx;
  const fy = oy - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) {
    const n = normalize(ox - cx, oy - cy);
    return { t: 0, x: ox, y: oy, nx: n.x, ny: n.y };
  }
  const b = fx * d.x + fy * d.y;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t = -b - sq >= 0 ? -b - sq : -b + sq;
  if (t < 0) return null;
  const x = ox + d.x * t;
  const y = oy + d.y * t;
  const n = normalize(x - cx, y - cy);
  return { t, x, y, nx: n.x, ny: n.y };
}

/** Ray vs axis-aligned rect (slab test); normal is the face the ray enters. */
export function rayRect(ox: number, oy: number, dx: number, dy: number, rect: Rect): RayHit | null {
  const d = normalize(dx, dy);
  if (d.x === 0 && d.y === 0) return null;
  let tmin = 0;
  let tmax = Infinity;
  let nx = 0;
  let ny = 0;
  const axes: Array<[number, number, number, number]> = [
    [ox, d.x, rect.x, rect.x + rect.w],
    [oy, d.y, rect.y, rect.y + rect.h],
  ];
  for (let a = 0; a < 2; a++) {
    const [origin, delta, min, max] = axes[a] as [number, number, number, number];
    if (Math.abs(delta) < 1e-9) {
      if (origin < min || origin > max) return null;
      continue;
    }
    let t1 = (min - origin) / delta;
    let t2 = (max - origin) / delta;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = a === 0 ? sign : 0;
      ny = a === 1 ? sign : 0;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  if (tmin === 0) return { t: 0, x: ox, y: oy, nx: 0, ny: 0 };
  return { t: tmin, x: ox + d.x * tmin, y: oy + d.y * tmin, nx, ny };
}

/** Ray vs finite segment; normal faces back toward the ray origin. */
export function raySegment(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): RayHit | null {
  const d = normalize(dx, dy);
  if (d.x === 0 && d.y === 0) return null;
  const sx = x2 - x1;
  const sy = y2 - y1;
  const denom = d.x * sy - d.y * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qx = x1 - ox;
  const qy = y1 - oy;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * d.y - qy * d.x) / denom;
  if (t < 0 || u < 0 || u > 1) return null;
  let n = normalize(-sy, sx);
  if (n.x * d.x + n.y * d.y > 0) n = { x: -n.x, y: -n.y };
  return { t, x: ox + d.x * t, y: oy + d.y * t, nx: n.x, ny: n.y };
}

/** Reflects direction around normal n (normal is normalized internally). */
export function reflect(dx: number, dy: number, nx: number, ny: number): Vec2 {
  const n = normalize(nx, ny);
  if (n.x === 0 && n.y === 0) return { x: dx, y: dy };
  const dot = dx * n.x + dy * n.y;
  return { x: dx - 2 * dot * n.x, y: dy - 2 * dot * n.y };
}

// ---------- Canvas 2D helpers ----------

export interface AimDrawStyle {
  color?: string;
  alpha?: number;
  lineWidth?: number;
  dash?: readonly number[];
  arrow?: boolean;
  arrowSize?: number;
}

function beginStroke(ctx: CanvasRenderingContext2D, style: AimDrawStyle): void {
  ctx.save();
  ctx.globalAlpha = style.alpha ?? 0.85;
  ctx.strokeStyle = style.color ?? '#334155';
  ctx.fillStyle = style.color ?? '#334155';
  ctx.lineWidth = style.lineWidth ?? 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (style.dash) ctx.setLineDash([...style.dash]);
}

export function drawAimLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: AimDrawStyle = {},
): void {
  const st: AimDrawStyle = { ...style, arrow: style.arrow ?? true };
  beginStroke(ctx, st);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  if (st.arrow) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len > 6) {
      const ux = dx / len;
      const uy = dy / len;
      const size = Math.min(st.arrowSize ?? 8, len * 0.4);
      const baseX = x2 - ux * size;
      const baseY = y2 - uy * size;
      const px = -uy * size * 0.55;
      const py = ux * size * 0.55;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(baseX + px, baseY + py);
      ctx.lineTo(baseX - px, baseY - py);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Dotted guide through a polyline (e.g. a bounce preview). */
export function drawDottedPath(
  ctx: CanvasRenderingContext2D,
  pts: readonly Vec2[],
  style: AimDrawStyle & { step?: number; dotRadius?: number } = {},
): void {
  if (pts.length < 2) return;
  const step = Math.max(3, style.step ?? 9);
  const radius = style.dotRadius ?? 2.2;
  beginStroke(ctx, style);
  ctx.setLineDash([]);
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Vec2;
    const b = pts[i] as Vec2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    let d = carry;
    while (d <= len) {
      const k = d / len;
      ctx.beginPath();
      ctx.arc(a.x + dx * k, a.y + dy * k, radius, 0, TAU);
      ctx.fill();
      d += step;
    }
    carry = d - len;
  }
  ctx.restore();
}

export interface PowerArcStyle {
  color?: string;
  baseColor?: string;
  lineWidth?: number;
  alpha?: number;
}

export function drawPowerArc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  power: number,
  style: PowerArcStyle = {},
): void {
  const p = clamp(power, 0, 1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = style.lineWidth ?? 4;
  ctx.globalAlpha = style.alpha ?? 0.9;
  ctx.strokeStyle = style.baseColor ?? 'rgba(127,127,127,0.28)';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.stroke();
  if (p > 0.001) {
    ctx.strokeStyle = style.color ?? '#f59e0b';
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * p);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- DOM gesture binder ----------

export interface AimGestureOptions {
  surface: HTMLElement;
  /** Maps client coordinates to design-space coordinates (e.g. VirtualStage.clientToLogical). */
  toLogical: (clientX: number, clientY: number) => Vec2;
  /** Current logical anchor (ball / throw line); read on pointerdown and pointermove. */
  anchor: () => Vec2;
  maxDrag?: number;
  mode?: AimMode;
  minPower?: number;
  enabled?: () => boolean;
  onStart?: (aim: AimVector) => void;
  onAim?: (aim: AimVector) => void;
  onRelease?: (aim: AimVector) => void;
  onInvalid?: (aim: AimVector) => void;
  onCancel?: () => void;
}

export interface AimGestureHandle {
  isDragging(): boolean;
  getAim(): AimVector | null;
  dispose(): void;
}

/**
 * Pointer drag aim binder for touch / mouse. Keeps pointer capture, emits live aim vectors,
 * and only releases shots above `minPower` (tiny taps route to `onInvalid`).
 */
export function bindAimDrag(opts: AimGestureOptions): AimGestureHandle {
  const { surface } = opts;
  const maxDrag = opts.maxDrag ?? 120;
  const mode = opts.mode ?? 'pull';
  const minPower = opts.minPower ?? 0.06;
  let activeId: number | null = null;
  let aim: AimVector | null = null;

  function compute(e: PointerEvent): AimVector {
    const a = opts.anchor();
    const p = opts.toLogical(e.clientX, e.clientY);
    return dragToAim(p.x - a.x, p.y - a.y, maxDrag, mode);
  }

  const onDown = (e: PointerEvent): void => {
    if (activeId !== null) return;
    if (opts.enabled && !opts.enabled()) return;
    e.preventDefault();
    activeId = e.pointerId;
    aim = compute(e);
    opts.onStart?.(aim);
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
  };

  const onMove = (e: PointerEvent): void => {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    aim = compute(e);
    opts.onAim?.(aim);
  };

  function finish(e: PointerEvent, ok: boolean): void {
    if (e.pointerId !== activeId) return;
    activeId = null;
    try {
      if (surface.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const final = aim;
    aim = null;
    if (!ok) {
      opts.onCancel?.();
      return;
    }
    if (final && final.power >= minPower && (final.dirX !== 0 || final.dirY !== 0)) {
      opts.onRelease?.(final);
    } else if (final) {
      opts.onInvalid?.(final);
    }
  }

  const onUp = (e: PointerEvent): void => finish(e, true);
  const onCancel = (e: PointerEvent): void => finish(e, false);
  const onMenu = (e: Event): void => e.preventDefault();

  surface.addEventListener('pointerdown', onDown);
  surface.addEventListener('pointermove', onMove);
  surface.addEventListener('pointerup', onUp);
  surface.addEventListener('pointercancel', onCancel);
  surface.addEventListener('contextmenu', onMenu);

  return {
    isDragging: () => activeId !== null,
    getAim: () => aim,
    dispose(): void {
      surface.removeEventListener('pointerdown', onDown);
      surface.removeEventListener('pointermove', onMove);
      surface.removeEventListener('pointerup', onUp);
      surface.removeEventListener('pointercancel', onCancel);
      surface.removeEventListener('contextmenu', onMenu);
      activeId = null;
      aim = null;
    },
  };
}