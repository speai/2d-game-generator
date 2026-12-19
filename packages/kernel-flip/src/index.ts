/**
 * kernel-flip — deterministic bottle-flip timing + arcade physics.
 *
 * The player stops an oscillating meter; the timing accuracy maps to launch impulse and
 * spin rate. The bottle tumbles under gravity and is caught upright only when its landing
 * angle is within the difficulty tolerance of a full turn. Pure state + verified commands.
 */

export type FlipMode = 'classic' | 'endless';
export type FlipDifficulty = 'easy' | 'normal' | 'hard';
export type FlipGrade = 'perfect' | 'good' | 'ok' | 'miss';
export type FlipPhase = 'ready' | 'flying' | 'result';

export interface ConfigFlip {
  mode: FlipMode;
  difficulty: FlipDifficulty;
}

export interface FlipTuning {
  /** Full 0→1→0 sweep of the timing pointer. */
  pointerPeriodMs: number;
  /** Maximum landing tilt (degrees) that still counts as upright. */
  uprightDeg: number;
  /** Gravity in logical px/s². */
  gravity: number;
}

export const FLIP_W = 360;
export const FLIP_H = 520;
export const FLIP_GROUND_Y = 438;
export const FLIP_CENTER_X = 180;
export const FLIP_HALF_H = 38;
export const FLIP_CLASSIC_FLIPS = 10;
export const FLIP_ENDLESS_LIVES = 3;

export const FLIP_TUNING: Record<FlipDifficulty, FlipTuning> = {
  easy: { pointerPeriodMs: 1500, uprightDeg: 28, gravity: 1050 },
  normal: { pointerPeriodMs: 1150, uprightDeg: 20, gravity: 1100 },
  hard: { pointerPeriodMs: 860, uprightDeg: 12, gravity: 1160 },
};

export interface FlipResult {
  success: boolean;
  grade: FlipGrade;
  accuracy: number;
  points: number;
  errorDeg: number;
  direction: 1 | -1;
}

export interface StateFlip {
  config: ConfigFlip;
  status: 'playing' | 'over';
  phase: FlipPhase;
  mode: FlipMode;
  difficulty: FlipDifficulty;
  score: number;
  combo: number;
  bestCombo: number;
  attempts: number;
  successes: number;
  lives: number;
  /** Bottle centre in logical coordinates. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Launch vertical velocity and elapsed flight time for exact frame-rate independent arcs. */
  launchVy: number;
  flightT: number;
  flightTime: number;
  /** Rotation in degrees (clockwise positive). */
  angleDeg: number;
  angularVel: number;
  last: FlipResult | null;
  rngState: number;
}

export type FlipCommand = { type: 'toss'; timing: number } | { type: 'next' };

export type FlipEvent =
  | { type: 'toss'; grade: FlipGrade; accuracy: number }
  | { type: 'landed'; result: FlipResult; score: number; combo: number; lives: number }
  | { type: 'over'; score: number; successes: number; attempts: number; bestCombo: number };

export interface FlipStep {
  state: StateFlip;
  events: FlipEvent[];
}

export function normalizeConfigFlip(raw?: { mode?: unknown; difficulty?: unknown } | null): ConfigFlip {
  const mode: FlipMode = raw?.mode === 'endless' ? 'endless' : 'classic';
  const d = raw?.difficulty;
  const difficulty: FlipDifficulty = d === 'easy' || d === 'hard' ? d : 'normal';
  return { mode, difficulty };
}

export function createStateFlip(seed: number, rawConfig?: { mode?: unknown; difficulty?: unknown } | null): StateFlip {
  const config = normalizeConfigFlip(rawConfig);
  return {
    config,
    status: 'playing',
    phase: 'ready',
    mode: config.mode,
    difficulty: config.difficulty,
    score: 0,
    combo: 0,
    bestCombo: 0,
    attempts: 0,
    successes: 0,
    lives: config.mode === 'endless' ? FLIP_ENDLESS_LIVES : 0,
    x: FLIP_CENTER_X,
    y: FLIP_GROUND_Y - FLIP_HALF_H,
    vx: 0,
    vy: 0,
    launchVy: 0,
    flightT: 0,
    flightTime: 0,
    angleDeg: 0,
    angularVel: 0,
    last: null,
    rngState: (seed >>> 0) || 1,
  };
}

function cloneState(s: StateFlip): StateFlip {
  return { ...s, config: { ...s.config }, last: s.last ? { ...s.last } : null };
}

function nextRandom(s: StateFlip): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function flipRemaining(state: StateFlip): number {
  if (state.mode === 'classic') return Math.max(0, FLIP_CLASSIC_FLIPS - state.attempts);
  if (state.phase === 'ready') return state.lives;
  return state.lives;
}

/** Accuracy 0..1 from a timing pointer position (ideal at 0.5). */
export function flipAccuracy(timing: number): number {
  const t = Number.isFinite(timing) ? Math.max(0, Math.min(1, timing)) : 0;
  return Math.max(0, 1 - Math.abs(t - 0.5) * 2);
}

export function flipGradeFor(accuracy: number): FlipGrade {
  if (accuracy >= 0.9) return 'perfect';
  if (accuracy >= 0.68) return 'good';
  if (accuracy >= 0.35) return 'ok';
  return 'miss';
}

/** Tilt error in degrees to the nearest upright orientation. */
export function uprightError(angleDeg: number): number {
  const r = ((angleDeg % 360) + 360) % 360;
  return Math.min(r, 360 - r);
}

function land(state: StateFlip, events: FlipEvent[]): void {
  const tune = FLIP_TUNING[state.difficulty];
  const last = state.last;
  const err = uprightError(state.angleDeg);
  // `last` temporarily holds the toss accuracy before landing.
  const accuracy = last ? last.accuracy : 0;
  const grade = flipGradeFor(accuracy);
  const success = err <= tune.uprightDeg + 1e-6 && grade !== 'miss';
  let points = 0;
  if (success) {
    const base = grade === 'perfect' ? 100 : grade === 'good' ? 70 : 42;
    state.successes += 1;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const mult = Math.min(4, 1 + Math.floor(state.combo / 3) * 0.5);
    points = Math.round(base * mult);
    state.score += points;
    state.angleDeg = 0;
  } else {
    state.combo = 0;
    if (state.mode === 'endless') state.lives = Math.max(0, state.lives - 1);
  }
  state.vx = 0;
  state.vy = 0;
  state.launchVy = 0;
  state.flightT = 0;
  state.flightTime = 0;
  state.angularVel = 0;
  state.y = FLIP_GROUND_Y - FLIP_HALF_H;
  const result: FlipResult = {
    success,
    grade,
    accuracy,
    points,
    errorDeg: Math.round(err * 10) / 10,
    direction: last?.direction ?? 1,
  };
  state.last = result;
  state.phase = 'result';
  events.push({ type: 'landed', result, score: state.score, combo: state.combo, lives: state.lives });
}

export function dispatchFlip(state: StateFlip, command: FlipCommand): FlipStep {
  const events: FlipEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'toss' && next.phase === 'ready') {
    const accuracy = flipAccuracy(command.timing);
    const grade = flipGradeFor(accuracy);
    const tune = FLIP_TUNING[next.difficulty];
    const flightTime = (2 * (400 + 120 * accuracy)) / tune.gravity;
    const dir: 1 | -1 = nextRandom(next) < 0.5 ? 1 : -1;
    // Landing tilt grows smoothly as accuracy drops; a perfect input lands exactly upright.
    const spinDeg = 720 + 220 * Math.pow(1 - accuracy, 1.7);
    next.attempts += 1;
    next.phase = 'flying';
    next.x = FLIP_CENTER_X;
    next.y = FLIP_GROUND_Y - FLIP_HALF_H;
    next.vx = (nextRandom(next) * 2 - 1) * 34 * (0.4 + accuracy);
    next.vy = -(400 + 120 * accuracy);
    next.launchVy = next.vy;
    next.flightT = 0;
    next.flightTime = flightTime;
    next.angleDeg = 0;
    next.angularVel = (dir * spinDeg) / flightTime;
    next.last = {
      success: false,
      grade,
      accuracy,
      points: 0,
      errorDeg: 0,
      direction: dir,
    };
    events.push({ type: 'toss', grade, accuracy });
    return { state: next, events };
  }

  if (command.type === 'next' && next.phase === 'result') {
    const classicDone = next.mode === 'classic' && next.attempts >= FLIP_CLASSIC_FLIPS;
    const endlessDone = next.mode === 'endless' && next.lives <= 0;
    if (classicDone || endlessDone) {
      next.status = 'over';
      events.push({
        type: 'over',
        score: next.score,
        successes: next.successes,
        attempts: next.attempts,
        bestCombo: next.bestCombo,
      });
      return { state: next, events };
    }
    next.phase = 'ready';
    next.x = FLIP_CENTER_X;
    next.y = FLIP_GROUND_Y - FLIP_HALF_H;
    next.vx = 0;
    next.vy = 0;
    next.launchVy = 0;
    next.flightT = 0;
    next.flightTime = 0;
    next.angleDeg = 0;
    next.angularVel = 0;
  }
  return { state: next, events };
}

/** Advances the airborne bottle; lands deterministically when it returns to the ground line. */
export function tickFlip(state: StateFlip, dtMs: number): FlipStep {
  const events: FlipEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing' || next.phase !== 'flying') return { state: next, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0) / 1000;
  if (dt <= 0 || next.flightTime <= 0) return { state: next, events };
  const g = FLIP_TUNING[next.difficulty].gravity;
  next.flightT = Math.min(next.flightTime, next.flightT + dt);
  const t = next.flightT;
  // Closed-form ballistic arc: identical landing angle regardless of frame pacing.
  next.x = FLIP_CENTER_X + next.vx * t;
  next.y = FLIP_GROUND_Y - FLIP_HALF_H + next.launchVy * t + 0.5 * g * t * t;
  next.vy = next.launchVy + g * t;
  next.angleDeg = next.angularVel * t;
  if (next.flightT >= next.flightTime - 1e-9) {
    next.flightT = next.flightTime;
    next.x = Math.max(54, Math.min(FLIP_W - 54, FLIP_CENTER_X + next.vx * next.flightTime));
    next.y = FLIP_GROUND_Y - FLIP_HALF_H;
    next.angleDeg = next.angularVel * next.flightTime;
    land(next, events);
  }
  return { state: next, events };
}