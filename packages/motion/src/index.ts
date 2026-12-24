/**
 * @games/motion — 零依赖实时运动底座。
 *
 * 为无尽跑酷 / 喷气 / 重力翻转 / 滑翔 / 平衡塔等实时模板提供纯函数物理原语：
 * 一维竖直积分（stepBodyY）、往返运动（stepPingPong）、区间重叠（overlap1D）、
 * 加权重心（weightedCenter）、确定性风场（windAt）与缺口生成（gapWindow）。
 * 所有函数都是确定性的、无副作用的，可直接在纯函数内核与渲染层复用。
 */

export interface BodyYOptions {
  /** 每秒阻力系数，0 表示无阻力；采用指数衰减，帧率无关。 */
  drag?: number;
  /** 速度绝对值上限（px/s）；<= 0 或省略表示不限制。 */
  maxAbsVy?: number;
}

export interface PingPongState {
  pos: number;
  dir: 1 | -1;
}

export interface GapWindow {
  /** 缺口中心（逻辑像素）。 */
  center: number;
  /** 缺口上沿。 */
  min: number;
  /** 缺口下沿。 */
  max: number;
}

/** 将数值限制在 [lo, hi] 闭区间内。 */
export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/** 将数值限制在 [0, 1]。 */
export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/** 以固定步长逼近目标值。 */
export function approach(value: number, target: number, maxDelta: number): number {
  if (maxDelta <= 0) return value;
  const d = target - value;
  if (Math.abs(d) <= maxDelta) return target;
  return value + Math.sign(d) * maxDelta;
}

/**
 * 一维竖直运动积分（屏幕坐标：y 向下为正，加速度 > 0 向下）。
 * 先按加速度积分速度，再应用指数阻力与限速，最后按新速度推进位置。
 */
export function stepBodyY(
  y: number,
  vy: number,
  accelY: number,
  dtMs: number,
  opts: BodyYOptions = {},
): { y: number; vy: number } {
  const dt = Math.max(0, dtMs) / 1000;
  if (dt === 0) return { y, vy };
  const drag = opts.drag ?? 0;
  let nextVy: number;
  let dy: number;
  if (drag > 0) {
    // Closed-form solution of dv/dt = a - k·v: exact for any dt, so frame pacing never
    // changes a trajectory that shares the same total elapsed time.
    const e = Math.exp(-drag * dt);
    const terminal = accelY / drag;
    const term = vy - terminal;
    nextVy = term * e + terminal;
    dy = (term * (1 - e)) / drag + terminal * dt;
  } else {
    nextVy = vy + accelY * dt;
    dy = vy * dt + 0.5 * accelY * dt * dt;
  }
  const cap = opts.maxAbsVy ?? 0;
  if (cap > 0) nextVy = clamp(nextVy, -cap, cap);
  return { y: y + dy, vy: nextVy };
}

/**
 * 直线往返运动（三角波），碰到端点立即折返，并保留越界余量。
 * 适合吊车滑块、巡逻障碍等周期运动。
 */
export function stepPingPong(
  pos: number,
  dir: 1 | -1,
  speedPxPerSec: number,
  dtMs: number,
  min: number,
  max: number,
): PingPongState {
  if (max <= min) return { pos: min, dir };
  const span = max - min;
  let p = pos - min;
  let d: 1 | -1 = dir;
  let travel = Math.max(0, speedPxPerSec) * (Math.max(0, dtMs) / 1000);
  // 处理极端大 dt：先在 [0, span] 内折叠。
  if (p < 0 || p > span) {
    p = foldSpan(p, span);
  }
  while (travel > 0) {
    if (d === 1) {
      const room = span - p;
      if (travel <= room) {
        p += travel;
        travel = 0;
      } else {
        travel -= room;
        p = span;
        d = -1;
      }
    } else {
      const room = p;
      if (travel <= room) {
        p -= travel;
        travel = 0;
      } else {
        travel -= room;
        p = 0;
        d = 1;
      }
    }
  }
  return { pos: min + p, dir: d };
}

function foldSpan(p: number, span: number): number {
  const period = span * 2;
  let m = ((p % period) + period) % period;
  if (m > span) m = period - m;
  return m;
}

/** 两个一维闭区间的重叠长度；不重叠返回 0。 */
export function overlap1D(aMin: number, aMax: number, bMin: number, bMax: number): number {
  const lo = Math.max(aMin, bMin);
  const hi = Math.min(aMax, bMax);
  return hi > lo ? hi - lo : 0;
}

/** 加权重心；空列表返回 fallback（默认 0）。 */
export function weightedCenter(items: readonly { x: number; weight: number }[], fallback = 0): number {
  let sum = 0;
  let total = 0;
  for (const it of items) {
    if (!Number.isFinite(it.x) || !Number.isFinite(it.weight) || it.weight <= 0) continue;
    sum += it.x * it.weight;
    total += it.weight;
  }
  return total > 0 ? sum / total : fallback;
}

/**
 * 确定性风场：返回 [-1, 1] 的无量纲值，正值为上升气流（对屏幕向上）。
 * 由滑翔距离与随机相位共同决定，不含时间累积误差。
 */
export function windAt(distance: number, phase: number, strength: number): number {
  if (strength === 0) return 0;
  const raw = 0.65 * Math.sin(distance * 0.011 + phase) + 0.35 * Math.sin(distance * 0.031 - phase * 1.7);
  return clamp(raw, -1, 1) * strength;
}

/**
 * 在 [margin, height - margin] 内切出一个大小为 gapSize 的缺口。
 * rand 为 [0, 1) 的确定性随机数；提供 prevCenter/maxShift 时限制单次跳变，
 * 保证连续障碍在玩家可控范围内。
 */
export function gapWindow(
  rand: number,
  height: number,
  gapSize: number,
  margin: number,
  prevCenter?: number,
  maxShift?: number,
): GapWindow {
  const g = clamp(gapSize, 8, Math.max(8, height - margin * 2));
  const lo = margin + g / 2;
  const hi = height - margin - g / 2;
  const r = clamp01(rand);
  let center = lo + r * Math.max(0, hi - lo);
  if (prevCenter !== undefined && maxShift !== undefined && maxShift >= 0 && hi > lo) {
    const shifted = clamp(center, prevCenter - maxShift, prevCenter + maxShift);
    center = clamp(shifted, lo, hi);
  } else {
    center = clamp(center, lo, hi);
  }
  return { center, min: center - g / 2, max: center + g / 2 };
}
/** 一维速度积分：按加速度推进并限制在 [minSpeed, maxSpeed]（用于赛车/冲刺/传送带等）。 */
export function integrateSpeed(
  speed: number,
  accel: number,
  dtMs: number,
  minSpeed = 0,
  maxSpeed = Number.POSITIVE_INFINITY,
): number {
  const lo = Number.isFinite(minSpeed) ? minSpeed : 0;
  const hi = Number.isFinite(maxSpeed) && maxSpeed >= lo ? maxSpeed : lo;
  const dt = Math.max(0, dtMs) / 1000;
  const next = (Number.isFinite(speed) ? speed : 0) + (Number.isFinite(accel) ? accel : 0) * dt;
  return clamp(next, lo, hi);
}

/**
 * 平台跳跃/俯视移动的水平速度步进：有方向输入时向目标速度加速，
 * 松开时按摩擦减速；帧率无关（dt 以毫秒传入）。
 */
export function stepRun(
  vx: number,
  moveDir: number,
  accel: number,
  friction: number,
  dtMs: number,
  maxSpeed: number,
): number {
  const dt = Math.max(0, dtMs) / 1000;
  const cap = Math.max(0, maxSpeed);
  const dir = clamp(moveDir, -1, 1);
  if (Math.abs(dir) < 0.01) {
    return approach(Number.isFinite(vx) ? vx : 0, 0, Math.max(0, friction) * dt);
  }
  const target = dir * cap;
  return approach(Number.isFinite(vx) ? vx : 0, target, Math.max(0, accel) * dt);
}

// ---------------------------------------------------------------------------
// Tilt / lean integration (0.32.0)
// Used by slope riding, air rotation and balance templates.
// ---------------------------------------------------------------------------

export interface TiltOptions {
  /** Angular damping per second (exponential decay). */
  damping?: number;
  /** Absolute angular velocity cap (rad/s). */
  maxAbsSpeed?: number;
  /** Optional absolute angle cap (rad); when clamped the angular velocity resets to 0. */
  maxAbsAngle?: number;
}

/**
 * Advances a tilt angle with torque + exponential damping and safe clamping.
 * Positive torque rotates clockwise in screen coordinates. Frame-rate independent.
 */
export function stepTilt(
  angle: number,
  angularVelocity: number,
  torque: number,
  dtMs: number,
  opts: TiltOptions = {},
): { angle: number; angularVelocity: number } {
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0) / 1000;
  const a = Number.isFinite(angle) ? angle : 0;
  let av = Number.isFinite(angularVelocity) ? angularVelocity : 0;
  if (dt === 0) return { angle: a, angularVelocity: av };
  const damping = Math.max(0, opts.damping ?? 0);
  if (damping > 0) av *= Math.exp(-damping * dt);
  av += (Number.isFinite(torque) ? torque : 0) * dt;
  const maxSpeed = opts.maxAbsSpeed ?? 0;
  if (maxSpeed > 0) av = clamp(av, -maxSpeed, maxSpeed);
  let nextAngle = a + av * dt;
  const maxAngle = opts.maxAbsAngle ?? 0;
  if (maxAngle > 0 && Math.abs(nextAngle) > maxAngle) {
    nextAngle = clamp(nextAngle, -maxAngle, maxAngle);
    av = 0;
  }
  return { angle: nextAngle, angularVelocity: av };
}
