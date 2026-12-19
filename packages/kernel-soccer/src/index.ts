/**
 * kernel-soccer — deterministic top-down penalty shootout.
 * Aim at the goal mouth, release a curved strike and beat a diving keeper.
 * Five-kick series or 60-second timed mode; all keeper decisions come from the seeded RNG.
 */

export type SoccerDifficulty = 'easy' | 'normal' | 'hard';
export type SoccerMode = 'series' | 'timed';

export interface ConfigSoccer {
  difficulty: SoccerDifficulty;
  mode: SoccerMode;
}

export interface StateSoccer {
  config: ConfigSoccer;
  phase: 'aiming' | 'flying' | 'result' | 'over';
  shotsTaken: number;
  goals: number;
  saved: number;
  missed: number;
  score: number;
  streak: number;
  bestStreak: number;
  timeLeftMs: number;
  flightTotalMs: number;
  flightRemainMs: number;
  resultRemainMs: number;
  aimX: number;
  power: number;
  curve: number;
  ball: { x: number; y: number };
  keeper: { x: number; targetX: number };
  rngState: number;
  lastResult: 'goal' | 'saved' | 'wide' | null;
}

export type SoccerCommand = { type: 'shoot'; aimX: number; power: number } | { type: 'tick'; ms: number };

export type SoccerEvent =
  | { type: 'shoot'; aimX: number; power: number; curve: number; flightMs: number }
  | { type: 'goal'; points: number; aimX: number; streak: number; corner: boolean }
  | { type: 'saved'; aimX: number; keeperX: number }
  | { type: 'wide'; aimX: number }
  | { type: 'reset' }
  | { type: 'over'; reason: 'series' | 'time'; score: number; goals: number; shots: number; bestStreak: number };

export interface SoccerStep {
  state: StateSoccer;
  events: SoccerEvent[];
}

export const SOCCER_W = 360;
export const SOCCER_H = 520;
export const SOCCER_GOAL_X1 = 84;
export const SOCCER_GOAL_X2 = 276;
export const SOCCER_GOAL_Y = 96;
export const SOCCER_SPOT_X = 180;
export const SOCCER_SPOT_Y = 398;
export const SOCCER_SHOTS = 5;
export const SOCCER_TIME_MS = 60000;
export const SOCCER_RESULT_MS = 900;
export const SOCCER_KEEPER_MIN = 100;
export const SOCCER_KEEPER_MAX = 260;
export const SOCCER_CURVE_BEND = 26;
export const SOCCER_REACH: Record<SoccerDifficulty, number> = { easy: 34, normal: 28, hard: 22 };
export const SOCCER_KEEPER_READ: Record<SoccerDifficulty, number> = { easy: 0.12, normal: 0.32, hard: 0.5 };

export function normalizeConfigSoccer(raw?: { difficulty?: unknown; mode?: unknown } | null): ConfigSoccer {
  const d = raw?.difficulty;
  const difficulty: SoccerDifficulty = d === 'easy' || d === 'hard' ? d : 'normal';
  const m = raw?.mode;
  const mode: SoccerMode = m === 'timed' ? 'timed' : 'series';
  return { difficulty, mode };
}

export function createStateSoccer(seed: number, rawConfig?: { difficulty?: unknown; mode?: unknown } | null): StateSoccer {
  const config = normalizeConfigSoccer(rawConfig);
  const rng = (seed >>> 0) || 1;
  return {
    config,
    phase: 'aiming',
    shotsTaken: 0,
    goals: 0,
    saved: 0,
    missed: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    timeLeftMs: config.mode === 'timed' ? SOCCER_TIME_MS : 0,
    flightTotalMs: 0,
    flightRemainMs: 0,
    resultRemainMs: 0,
    aimX: SOCCER_SPOT_X,
    power: 0.7,
    curve: 0,
    ball: { x: SOCCER_SPOT_X, y: SOCCER_SPOT_Y },
    keeper: { x: SOCCER_SPOT_X, targetX: SOCCER_SPOT_X },
    rngState: rng,
    lastResult: null,
  };
}

function cloneState(s: StateSoccer): StateSoccer {
  return {
    ...s,
    config: { ...s.config },
    ball: { ...s.ball },
    keeper: { ...s.keeper },
  };
}

function nextRandom(s: StateSoccer): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function soccerShotsLeft(state: StateSoccer): number {
  if (state.config.mode !== 'series') return 0;
  return Math.max(0, SOCCER_SHOTS - state.shotsTaken);
}

/** Points for a goal: 100 base + 25 corner bonus + 20 per extra streak (cap +40). */
export function soccerGoalPoints(aimX: number, streak: number): number {
  const edge = Math.min(aimX - SOCCER_GOAL_X1, SOCCER_GOAL_X2 - aimX);
  if (edge < 0) return 0;
  const corner = edge <= 32 ? 25 : 0;
  const streakBonus = Math.min(40, Math.max(0, streak - 1) * 20);
  return 100 + corner + streakBonus;
}

function resetForNextShot(s: StateSoccer): void {
  s.ball = { x: SOCCER_SPOT_X, y: SOCCER_SPOT_Y };
  s.keeper = { x: SOCCER_SPOT_X, targetX: SOCCER_SPOT_X };
  s.flightTotalMs = 0;
  s.flightRemainMs = 0;
  s.resultRemainMs = 0;
}

function finishRun(s: StateSoccer, reason: 'series' | 'time', events: SoccerEvent[]): void {
  s.phase = 'over';
  events.push({
    type: 'over',
    reason,
    score: s.score,
    goals: s.goals,
    shots: s.shotsTaken,
    bestStreak: s.bestStreak,
  });
}

export function dispatchSoccer(state: StateSoccer, command: SoccerCommand): SoccerStep {
  const events: SoccerEvent[] = [];
  const next = cloneState(state);

  if (command.type === 'shoot') {
    if (next.phase !== 'aiming') return { state: next, events };
    const aimX = Math.max(SOCCER_GOAL_X1 - 36, Math.min(SOCCER_GOAL_X2 + 36, command.aimX));
    const power = Math.max(0.15, Math.min(1, Number.isFinite(command.power) ? command.power : 0.15));
    const flightMs = Math.round(760 - power * 300);
    const curve = Math.max(-1, Math.min(1, (aimX - SOCCER_SPOT_X) / 96));
    const rand = nextRandom(next);
    const randX = SOCCER_KEEPER_MIN + rand * (SOCCER_KEEPER_MAX - SOCCER_KEEPER_MIN);
    const read = SOCCER_KEEPER_READ[next.config.difficulty];
    const targetX = Math.max(SOCCER_KEEPER_MIN, Math.min(SOCCER_KEEPER_MAX, randX + (aimX - randX) * read));
    next.aimX = aimX;
    next.power = power;
    next.curve = curve;
    next.flightTotalMs = flightMs;
    next.flightRemainMs = flightMs;
    next.resultRemainMs = 0;
    next.ball = { x: SOCCER_SPOT_X, y: SOCCER_SPOT_Y };
    next.keeper = { x: SOCCER_SPOT_X, targetX };
    next.shotsTaken += 1;
    next.lastResult = null;
    next.phase = 'flying';
    events.push({ type: 'shoot', aimX, power, curve, flightMs });
    return { state: next, events };
  }

  if (command.type === 'tick') {
    if (next.phase === 'over') return { state: next, events };
    const total = Math.max(0, Math.min(120, command.ms));
    if (total <= 0) return { state: next, events };

    if (next.config.mode === 'timed') {
      next.timeLeftMs = Math.max(0, next.timeLeftMs - total);
      if (next.phase === 'aiming' && next.timeLeftMs <= 0) {
        finishRun(next, 'time', events);
        return { state: next, events };
      }
    }

    if (next.phase === 'aiming') return { state: next, events };

    if (next.phase === 'flying') {
      next.flightRemainMs = Math.max(0, next.flightRemainMs - total);
      const u = next.flightTotalMs > 0 ? 1 - next.flightRemainMs / next.flightTotalMs : 1;
      const uc = Math.max(0, Math.min(1, u));
      const bend = next.curve * SOCCER_CURVE_BEND;
      next.ball.x = SOCCER_SPOT_X + (next.aimX - SOCCER_SPOT_X) * uc + bend * Math.sin(Math.PI * uc);
      next.ball.y = SOCCER_SPOT_Y + (SOCCER_GOAL_Y - SOCCER_SPOT_Y) * uc;
      const ease = 1 - Math.pow(1 - Math.min(1, uc * 1.12), 3);
      next.keeper.x = SOCCER_SPOT_X + (next.keeper.targetX - SOCCER_SPOT_X) * ease;

      if (next.flightRemainMs <= 0) {
        next.ball.x = next.aimX;
        next.ball.y = SOCCER_GOAL_Y;
        next.keeper.x = next.keeper.targetX;
        const inside = next.aimX >= SOCCER_GOAL_X1 + 3 && next.aimX <= SOCCER_GOAL_X2 - 3;
        const reach = SOCCER_REACH[next.config.difficulty];
        const saved = inside && Math.abs(next.keeper.x - next.aimX) <= reach;
        if (!inside) {
          next.missed += 1;
          next.streak = 0;
          next.lastResult = 'wide';
          events.push({ type: 'wide', aimX: next.aimX });
        } else if (saved) {
          next.saved += 1;
          next.streak = 0;
          next.lastResult = 'saved';
          events.push({ type: 'saved', aimX: next.aimX, keeperX: next.keeper.x });
        } else {
          next.goals += 1;
          next.streak += 1;
          next.bestStreak = Math.max(next.bestStreak, next.streak);
          const points = soccerGoalPoints(next.aimX, next.streak);
          next.score += points;
          next.lastResult = 'goal';
          const edge = Math.min(next.aimX - SOCCER_GOAL_X1, SOCCER_GOAL_X2 - next.aimX);
          events.push({ type: 'goal', points, aimX: next.aimX, streak: next.streak, corner: edge <= 32 });
        }
        next.phase = 'result';
        next.resultRemainMs = SOCCER_RESULT_MS;
      }
      return { state: next, events };
    }

    if (next.phase === 'result') {
      next.resultRemainMs = Math.max(0, next.resultRemainMs - total);
      if (next.resultRemainMs <= 0) {
        const seriesDone = next.config.mode === 'series' && next.shotsTaken >= SOCCER_SHOTS;
        const timeDone = next.config.mode === 'timed' && next.timeLeftMs <= 0;
        if (seriesDone) {
          finishRun(next, 'series', events);
        } else if (timeDone) {
          finishRun(next, 'time', events);
        } else {
          resetForNextShot(next);
          next.phase = 'aiming';
          events.push({ type: 'reset' });
        }
      }
      return { state: next, events };
    }
  }

  return { state: next, events };
}