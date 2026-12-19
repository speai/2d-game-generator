/**
 * kernel-skip — deterministic stone-skipping timing game.
 *
 * A meter sets the launch strength; each time the stone touches the water a second
 * timing hit keeps it skipping. Successful skips build combo and distance; a missed
 * ripple or a timeout sinks the stone. Closed-form arcs keep results frame-rate independent.
 */

export type SkipPower = 'light' | 'normal' | 'heavy';
export type SkipMode = 'stones' | 'timed';
export type SkipGrade = 'perfect' | 'good' | 'ok' | 'miss';
export type SkipPhase = 'ready' | 'flying' | 'ripple' | 'result';

export interface ConfigSkip {
  power: SkipPower;
  mode: SkipMode;
}

export const SKIP_W = 360;
export const SKIP_H = 520;
export const SKIP_WATER_Y = 360;
export const SKIP_START_X = 70;
export const SKIP_START_Y = 300;
export const SKIP_GRAVITY = 560;
export const SKIP_STONES = 3;
export const SKIP_TIMED_MS = 45000;
export const SKIP_RIPPLE_LIMIT_MS = 1500;
export const SKIP_RIPPLE_PERIOD_MS = 780;

export const SKIP_POWER_MULT: Record<SkipPower, { vx: number; vy: number; score: number }> = {
  light: { vx: 0.88, vy: 0.86, score: 1.15 },
  normal: { vx: 1, vy: 1, score: 1 },
  heavy: { vx: 1.14, vy: 1.12, score: 0.9 },
};

export interface SkipResult {
  kind: 'launch' | 'skip' | 'sink';
  grade: SkipGrade;
  accuracy: number;
  points: number;
  bounce: number;
}

export interface StateSkip {
  config: ConfigSkip;
  power: SkipPower;
  mode: SkipMode;
  status: 'playing' | 'over';
  phase: SkipPhase;
  score: number;
  distanceM: number;
  bounces: number;
  totalBounces: number;
  bestBounce: number;
  combo: number;
  bestCombo: number;
  stones: number;
  timeLeftMs: number;
  /** Stone centre in world/screen logical coordinates (x grows to the right). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  originX: number;
  originY: number;
  flightT: number;
  flightTime: number;
  vy0: number;
  rippleMs: number;
  last: SkipResult | null;
  rngState: number;
}

export type SkipCommand = { type: 'launch'; timing: number } | { type: 'skip'; timing: number } | { type: 'next' };

export type SkipEvent =
  | { type: 'launch'; accuracy: number; grade: SkipGrade }
  | { type: 'skip'; result: SkipResult; score: number; combo: number }
  | { type: 'sunk'; reason: 'miss' | 'timeout'; stones: number; respawn: boolean }
  | { type: 'over'; score: number; distanceM: number; bounces: number; bestCombo: number };

export interface SkipStep {
  state: StateSkip;
  events: SkipEvent[];
}

export function normalizeConfigSkip(raw?: { power?: unknown; mode?: unknown } | null): ConfigSkip {
  const p = raw?.power;
  const power: SkipPower = p === 'light' || p === 'heavy' ? p : 'normal';
  const mode: SkipMode = raw?.mode === 'timed' ? 'timed' : 'stones';
  return { power, mode };
}

export function createStateSkip(seed: number, rawConfig?: { power?: unknown; mode?: unknown } | null): StateSkip {
  const config = normalizeConfigSkip(rawConfig);
  return {
    config,
    power: config.power,
    mode: config.mode,
    status: 'playing',
    phase: 'ready',
    score: 0,
    distanceM: 0,
    bounces: 0,
    totalBounces: 0,
    bestBounce: 0,
    combo: 0,
    bestCombo: 0,
    stones: config.mode === 'stones' ? SKIP_STONES : 0,
    timeLeftMs: config.mode === 'timed' ? SKIP_TIMED_MS : 0,
    x: SKIP_START_X,
    y: SKIP_START_Y,
    vx: 0,
    vy: 0,
    rot: 0,
    originX: SKIP_START_X,
    originY: SKIP_START_Y,
    flightT: 0,
    flightTime: 0,
    vy0: 0,
    rippleMs: 0,
    last: null,
    rngState: (seed >>> 0) || 1,
  };
}

function cloneState(s: StateSkip): StateSkip {
  return { ...s, config: { ...s.config }, last: s.last ? { ...s.last } : null };
}

export function skipAccuracy(timing: number): number {
  const t = Number.isFinite(timing) ? Math.max(0, Math.min(1, timing)) : 0;
  return Math.max(0, 1 - Math.abs(t - 0.5) * 2);
}

export function skipGradeFor(accuracy: number): SkipGrade {
  if (accuracy >= 0.9) return 'perfect';
  if (accuracy >= 0.68) return 'good';
  if (accuracy >= 0.4) return 'ok';
  return 'miss';
}

function startArc(state: StateSkip, originX: number, originY: number, vx: number, vy0: number): void {
  const dy = SKIP_WATER_Y - originY;
  // Solve originY + vy0·t + ½g·t² = WATER_Y for the positive root.
  const disc = Math.max(0, vy0 * vy0 + 2 * SKIP_GRAVITY * dy);
  const t = (-vy0 + Math.sqrt(disc)) / SKIP_GRAVITY;
  state.phase = 'flying';
  state.originX = originX;
  state.originY = originY;
  state.vx = vx;
  state.vy0 = vy0;
  state.vy = vy0;
  state.flightT = 0;
  state.flightTime = Math.max(0.05, t);
  state.x = originX;
  state.y = originY;
  state.rippleMs = 0;
}

function sinkStone(state: StateSkip, reason: 'miss' | 'timeout', events: SkipEvent[]): void {
  state.combo = 0;
  state.bounces = 0;
  state.last = { kind: 'sink', grade: 'miss', accuracy: 0, points: 0, bounce: 0 };
  if (state.mode === 'timed') {
    if (state.status === 'playing' && state.timeLeftMs > 0) {
      state.phase = 'ready';
      state.x = SKIP_START_X;
      state.y = SKIP_START_Y;
      state.rot = 0;
      state.vy = 0;
      events.push({ type: 'sunk', reason, stones: state.stones, respawn: true });
    }
    return;
  }
  state.stones = Math.max(0, state.stones - 1);
  state.phase = 'result';
  events.push({ type: 'sunk', reason, stones: state.stones, respawn: false });
}

export function dispatchSkip(state: StateSkip, command: SkipCommand): SkipStep {
  const events: SkipEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  const mult = SKIP_POWER_MULT[next.power];

  if (command.type === 'launch' && next.phase === 'ready') {
    const accuracy = skipAccuracy(command.timing);
    const grade = skipGradeFor(accuracy);
    const vx = (210 + 80 * accuracy) * mult.vx;
    const vy0 = -(150 + 60 * accuracy) * mult.vy;
    const launchPts = Math.round(18 * mult.score * (0.4 + accuracy * 0.6));
    next.score += launchPts;
    next.distanceM += 3.5 + accuracy * 3;
    next.last = { kind: 'launch', grade, accuracy, points: launchPts, bounce: 0 };
    startArc(next, SKIP_START_X, SKIP_START_Y, vx, vy0);
    events.push({ type: 'launch', accuracy, grade });
    return { state: next, events };
  }

  if (command.type === 'skip' && next.phase === 'ripple') {
    const accuracy = skipAccuracy(command.timing);
    const grade = skipGradeFor(accuracy);
    if (grade === 'miss') {
      sinkStone(next, 'miss', events);
      return { state: next, events };
    }
    next.bounces += 1;
    next.totalBounces += 1;
    next.bestBounce = Math.max(next.bestBounce, next.bounces);
    next.combo += 1;
    next.bestCombo = Math.max(next.bestCombo, next.combo);
    const cm = Math.min(4, 1 + Math.floor(next.combo / 3) * 0.5);
    const base = grade === 'perfect' ? 80 : grade === 'good' ? 56 : 34;
    const points = Math.round(base * cm * mult.score);
    next.score += points;
    next.distanceM += 2.4 + 2.2 * accuracy + next.bounces * 0.35;
    const nextVx = Math.min(330, next.vx * (0.8 + 0.14 * accuracy) + 34);
    const nextVy0 = -(90 + 68 * accuracy) * mult.vy;
    const result: SkipResult = { kind: 'skip', grade, accuracy, points, bounce: next.bounces };
    next.last = result;
    startArc(next, next.x, SKIP_WATER_Y, nextVx, nextVy0);
    events.push({ type: 'skip', result, score: next.score, combo: next.combo });
    return { state: next, events };
  }

  if (command.type === 'next' && next.phase === 'result') {
    if (next.stones <= 0) {
      next.status = 'over';
      events.push({
        type: 'over',
        score: next.score,
        distanceM: next.distanceM,
        bounces: next.totalBounces,
        bestCombo: next.bestCombo,
      });
      return { state: next, events };
    }
    next.phase = 'ready';
    next.x = SKIP_START_X;
    next.y = SKIP_START_Y;
    next.vx = 0;
    next.vy = 0;
    next.rot = 0;
    next.rippleMs = 0;
  }
  return { state: next, events };
}

export function tickSkip(state: StateSkip, dtMs: number): SkipStep {
  const events: SkipEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state: next, events };

  if (next.mode === 'timed') {
    next.timeLeftMs = Math.max(0, next.timeLeftMs - dt);
    if (next.timeLeftMs <= 0) {
      next.status = 'over';
      next.phase = 'result';
      events.push({
        type: 'over',
        score: next.score,
        distanceM: next.distanceM,
        bounces: next.totalBounces,
        bestCombo: next.bestCombo,
      });
      return { state: next, events };
    }
  }

  const dts = dt / 1000;
  if (next.phase === 'flying') {
    next.flightT = Math.min(next.flightTime, next.flightT + dts);
    const t = next.flightT;
    next.x = next.originX + next.vx * t;
    next.y = next.originY + next.vy0 * t + 0.5 * SKIP_GRAVITY * t * t;
    next.vy = next.vy0 + SKIP_GRAVITY * t;
    next.rot += dts * (next.vx > 0 ? 260 : 0);
    if (next.flightT >= next.flightTime - 1e-9) {
      next.flightT = next.flightTime;
      next.x = next.originX + next.vx * next.flightTime;
      next.y = SKIP_WATER_Y;
      next.vy = 0;
      next.phase = 'ripple';
      next.rippleMs = 0;
    }
  } else if (next.phase === 'ripple') {
    next.rippleMs += dt;
    if (next.rippleMs >= SKIP_RIPPLE_LIMIT_MS) {
      sinkStone(next, 'timeout', events);
    }
  }
  return { state: next, events };
}

/**
 * Converts the ripple timeout phase to a 0..1 timing ring progress; app uses this to draw
 * the shrinking ring and its own marker position via `cycle01(elapsed, SKIP_RIPPLE_PERIOD_MS)`.
 */
export function skipRippleProgress(state: StateSkip): number {
  return Math.max(0, Math.min(1, state.rippleMs / SKIP_RIPPLE_LIMIT_MS));
}