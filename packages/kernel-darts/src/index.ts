/**
 * kernel-darts — deterministic top-down darts board.
 * Aim anywhere on the board, release a drag-throw; power reduces the seeded sway radius,
 * then the landing point maps to inner/outer bull, single, triple and double rings.
 */

export type DartsDifficulty = 'easy' | 'normal' | 'hard';
export type DartsCount = 3 | 5;
export type DartRing = 'inner-bull' | 'outer-bull' | 'single' | 'triple' | 'double' | 'miss';

export interface ConfigDarts {
  difficulty: DartsDifficulty;
  darts: DartsCount;
}

export interface DartScore {
  score: number;
  ring: DartRing;
  /** Board number 1..20 (null for bulls and misses). */
  sector: number | null;
  multiplier: number;
  label: string;
}

export interface DartHit extends DartScore {
  index: number;
  x: number;
  y: number;
  aimX: number;
  aimY: number;
}

export interface StateDarts {
  config: ConfigDarts;
  score: number;
  dartsThrown: number;
  hits: DartHit[];
  lastHit: DartHit | null;
  status: 'playing' | 'over';
  rngState: number;
}

export type DartsCommand = { type: 'throw'; aimX: number; aimY: number; power: number };

export type DartsEvent =
  | { type: 'hit'; hit: DartHit }
  | { type: 'over'; score: number; darts: number; bestHit: number };

export interface DartsStep {
  state: StateDarts;
  events: DartsEvent[];
}

export const DARTS_W = 360;
export const DARTS_H = 440;
export const DARTS_BOARD_X = 180;
export const DARTS_BOARD_Y = 176;
export const DARTS_BOARD_R = 126;
export const DARTS_THROW_X = 180;
export const DARTS_THROW_Y = 398;
export const DARTS_INNER_BULL = 11;
export const DARTS_OUTER_BULL = 24;
export const DARTS_TRIPLE_IN = 62;
export const DARTS_TRIPLE_OUT = 72;
export const DARTS_DOUBLE_IN = 110;
export const DARTS_DOUBLE_OUT = 120;
export const DARTS_MIN_DRAG = 60;
export const DARTS_SWAY: Record<DartsDifficulty, number> = { easy: 5, normal: 12, hard: 21 };

/** Clockwise board numbers starting at the top (20). */
export const DARTS_SECTORS: readonly number[] = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export function normalizeConfigDarts(raw?: { difficulty?: unknown; darts?: unknown } | null): ConfigDarts {
  const d = raw?.difficulty;
  const difficulty: DartsDifficulty = d === 'easy' || d === 'hard' ? d : 'normal';
  const n = raw?.darts;
  const darts: DartsCount = n === 5 || n === '5' ? 5 : 3;
  return { difficulty, darts };
}

export function createStateDarts(seed: number, rawConfig?: { difficulty?: unknown; darts?: unknown } | null): StateDarts {
  return {
    config: normalizeConfigDarts(rawConfig),
    score: 0,
    dartsThrown: 0,
    hits: [],
    lastHit: null,
    status: 'playing',
    rngState: (seed >>> 0) || 1,
  };
}

function cloneState(s: StateDarts): StateDarts {
  return { ...s, config: { ...s.config }, hits: s.hits.map((h) => ({ ...h })), lastHit: s.lastHit ? { ...s.lastHit } : null };
}

function nextRandom(s: StateDarts): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

/** Sway radius shrinks as throw power rises. */
export function dartsSwayRadius(difficulty: DartsDifficulty, power: number): number {
  const p = Math.max(0, Math.min(1, power));
  return DARTS_SWAY[difficulty] * (1.25 - 0.55 * p);
}

/** Scores a board point in design-space coordinates. */
export function dartScoreAt(x: number, y: number): DartScore {
  const dx = x - DARTS_BOARD_X;
  const dy = y - DARTS_BOARD_Y;
  const dist = Math.hypot(dx, dy);
  if (dist > DARTS_DOUBLE_OUT) {
    return { score: 0, ring: 'miss', sector: null, multiplier: 0, label: '脱靶' };
  }
  if (dist <= DARTS_INNER_BULL) {
    return { score: 50, ring: 'inner-bull', sector: null, multiplier: 1, label: '内红心 50' };
  }
  if (dist <= DARTS_OUTER_BULL) {
    return { score: 25, ring: 'outer-bull', sector: null, multiplier: 1, label: '外红心 25' };
  }
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  const idx = Math.floor((deg + 90 + 9) / 18) % 20;
  const value = DARTS_SECTORS[idx] as number;
  let ring: DartRing = 'single';
  let multiplier = 1;
  let prefix = '单倍';
  if (dist >= DARTS_TRIPLE_IN && dist <= DARTS_TRIPLE_OUT) {
    ring = 'triple';
    multiplier = 3;
    prefix = '三倍';
  } else if (dist >= DARTS_DOUBLE_IN && dist <= DARTS_DOUBLE_OUT) {
    ring = 'double';
    multiplier = 2;
    prefix = '双倍';
  }
  return { score: value * multiplier, ring, sector: value, multiplier, label: `${prefix} ${value}` };
}

export function dartsLeft(state: StateDarts): number {
  return Math.max(0, state.config.darts - state.dartsThrown);
}

export function dispatchDarts(state: StateDarts, command: DartsCommand): DartsStep {
  const events: DartsEvent[] = [];
  const next = cloneState(state);
  if (command.type !== 'throw' || next.status !== 'playing') return { state: next, events };
  if (!Number.isFinite(command.aimX) || !Number.isFinite(command.aimY)) return { state: next, events };
  const power = Math.max(0, Math.min(1, Number.isFinite(command.power) ? command.power : 0));
  const dragDist = Math.hypot(command.aimX - DARTS_THROW_X, command.aimY - DARTS_THROW_Y);
  if (dragDist < DARTS_MIN_DRAG) return { state: next, events };

  const sway = dartsSwayRadius(next.config.difficulty, power);
  const angle = nextRandom(next) * Math.PI * 2;
  const radius = Math.sqrt(nextRandom(next)) * sway;
  const x = command.aimX + Math.cos(angle) * radius;
  const y = command.aimY + Math.sin(angle) * radius;
  const scored = dartScoreAt(x, y);
  next.dartsThrown += 1;
  next.score += scored.score;
  const hit: DartHit = {
    ...scored,
    index: next.dartsThrown,
    x,
    y,
    aimX: command.aimX,
    aimY: command.aimY,
  };
  next.hits.push(hit);
  next.lastHit = hit;
  events.push({ type: 'hit', hit });
  if (next.dartsThrown >= next.config.darts) {
    next.status = 'over';
    const bestHit = next.hits.reduce((m, h) => Math.max(m, h.score), 0);
    events.push({ type: 'over', score: next.score, darts: next.dartsThrown, bestHit });
  }
  return { state: next, events };
}