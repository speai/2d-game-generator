/**
 * kernel-tower — deterministic timing-and-balance stacking kernel.
 *
 * A crane trolley slides back and forth along the top rail. Tap to drop the hanging block:
 * it falls under gravity and lands on the current top block if the horizontal overlap is
 * large enough. Every landed block shifts the tower's weighted centre of mass; if the lean
 * leaves the safe zone the tower topples. Centre drops are "perfect" and build a combo.
 * Stack 10 blocks to crown the tower. Difficulty sets crane speed / tolerance; mode
 * (standard / strict) trades stricter tolerances for a 1.5× score multiplier.
 */

import type { GameKernel } from '@games/core';
import { clamp, overlap1D, stepBodyY, stepPingPong, weightedCenter } from '@games/motion';

export type TowerDifficulty = 'easy' | 'normal' | 'hard';
export type TowerMode = 'standard' | 'strict';
export type TowerEndReason = 'miss' | 'topple' | 'crown';

export const TOWER_STAGE_W = 360;
export const TOWER_STAGE_H = 520;
export const TOWER_BASE_X = 180;
export const TOWER_BASE_Y = 468;
export const TOWER_BASE_W = 176;
export const TOWER_BASE_H = 40;
export const TOWER_BLOCK_W = 72;
export const TOWER_BLOCK_H = 34;
export const TOWER_CRANE_MIN_X = 58;
export const TOWER_CRANE_MAX_X = 302;
export const TOWER_CRANE_BLOCK_TOP = 78;
export const TOWER_MAX_BLOCKS = 10;
export const TOWER_FALL_ACCEL = 1500;
export const TOWER_LEAN_SCALE = 1.8;

export interface TowerDifficultyDef {
  id: TowerDifficulty;
  name: string;
  speed: number;
  perfectWindow: number;
  maxLean: number;
  overlapMin: number;
}

export const TOWER_DIFFICULTIES: Record<TowerDifficulty, TowerDifficultyDef> = {
  easy: { id: 'easy', name: '轻松', speed: 136, perfectWindow: 10, maxLean: 70, overlapMin: 16 },
  normal: { id: 'normal', name: '标准', speed: 176, perfectWindow: 7, maxLean: 60, overlapMin: 20 },
  hard: { id: 'hard', name: '大师', speed: 218, perfectWindow: 5, maxLean: 50, overlapMin: 24 },
};

export const TOWER_DIFFICULTY_ORDER: readonly TowerDifficulty[] = ['easy', 'normal', 'hard'];

export const TOWER_MODES: Record<TowerMode, { id: TowerMode; name: string }> = {
  standard: { id: 'standard', name: '标准' },
  strict: { id: 'strict', name: '严格' },
};

export const TOWER_MODE_ORDER: readonly TowerMode[] = ['standard', 'strict'];

export interface ConfigTower {
  difficulty: TowerDifficulty;
  mode: TowerMode;
}

export interface TowerTuning {
  speed: number;
  perfectWindow: number;
  maxLean: number;
  overlapMin: number;
  scoreMult: number;
}

export interface TowerBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  perfect: boolean;
}

export interface StateTower {
  config: ConfigTower;
  difficulty: TowerDifficulty;
  mode: TowerMode;
  blocks: TowerBlock[];
  phase: 'aim' | 'fall' | 'done';
  craneX: number;
  craneDir: 1 | -1;
  fall: { x: number; y: number; vy: number } | null;
  combo: number;
  bestCombo: number;
  score: number;
  blockCount: number;
  lean: number;
  lastDx: number;
  lastPerfect: boolean;
  lastPoints: number;
  status: 'playing' | 'done';
  endedReason: TowerEndReason | null;
  elapsedMs: number;
}

export type CommandTower = { type: 'drop' };

export type TowerEvent =
  | { type: 'drop'; x: number }
  | { type: 'land'; x: number; dx: number; perfect: boolean; points: number; score: number; lean: number; blockCount: number; combo: number }
  | { type: 'miss'; x: number; dx: number; overlap: number; score: number }
  | { type: 'topple'; lean: number; maxLean: number; score: number; blockCount: number }
  | { type: 'crown'; score: number; blockCount: number }
  | { type: 'done'; reason: TowerEndReason; score: number; blockCount: number; bestCombo: number; elapsedMs: number };

export interface TowerStep {
  state: StateTower;
  events: TowerEvent[];
}

export function normalizeConfigTower(raw?: { difficulty?: unknown; mode?: unknown } | null): ConfigTower {
  const difficulty: TowerDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'normal' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  const mode: TowerMode = raw?.mode === 'standard' || raw?.mode === 'strict' ? raw.mode : 'standard';
  return { difficulty, mode };
}

/** Effective tuning after applying strict-mode adjustments. */
export function towerTuning(difficulty: TowerDifficulty, mode: TowerMode): TowerTuning {
  const base = TOWER_DIFFICULTIES[difficulty];
  const strict = mode === 'strict';
  return {
    speed: Math.round(base.speed * (strict ? 1.06 : 1)),
    perfectWindow: Math.max(3, base.perfectWindow - (strict ? 2 : 0)),
    maxLean: Math.round(base.maxLean * (strict ? 0.82 : 1)),
    overlapMin: base.overlapMin + (strict ? 4 : 0),
    scoreMult: strict ? 1.5 : 1,
  };
}

function cloneStateTower(s: StateTower): StateTower {
  return {
    ...s,
    config: { ...s.config },
    blocks: s.blocks.map((b) => ({ ...b })),
    fall: s.fall ? { ...s.fall } : null,
  };
}

export function towerTopBlock(s: StateTower): TowerBlock {
  return s.blocks[s.blocks.length - 1] as TowerBlock;
}

/** Lean metric: weighted centre of mass of the whole tower (mass ∝ block width), scaled. */
export function towerLean(s: Pick<StateTower, 'blocks'>): number {
  const com = weightedCenter(
    s.blocks.map((b) => ({ x: b.x, weight: b.w })),
    TOWER_BASE_X,
  );
  return Math.round((com - TOWER_BASE_X) * TOWER_LEAN_SCALE * 100) / 100;
}

export function createStateTower(seed: number, rawConfig?: { difficulty?: unknown; mode?: unknown } | null): StateTower {
  const config = normalizeConfigTower(rawConfig);
  const u = seed >>> 0;
  const startOffset = ((u % 70) / 70) * 60;
  return {
    config,
    difficulty: config.difficulty,
    mode: config.mode,
    blocks: [{ x: TOWER_BASE_X, y: TOWER_BASE_Y, w: TOWER_BASE_W, h: TOWER_BASE_H, perfect: false }],
    phase: 'aim',
    craneX: TOWER_CRANE_MIN_X + startOffset,
    craneDir: 1,
    fall: null,
    combo: 0,
    bestCombo: 0,
    score: 0,
    blockCount: 0,
    lean: 0,
    lastDx: 0,
    lastPerfect: false,
    lastPoints: 0,
    status: 'playing',
    endedReason: null,
    elapsedMs: 0,
  };
}

export function dispatchTower(state: StateTower, command: CommandTower): TowerStep {
  const next = cloneStateTower(state);
  const events: TowerEvent[] = [];
  if (next.status !== 'playing' || next.phase !== 'aim' || command.type !== 'drop') return { state: next, events };
  next.phase = 'fall';
  next.fall = { x: next.craneX, y: TOWER_CRANE_BLOCK_TOP, vy: 0 };
  events.push({ type: 'drop', x: next.craneX });
  return { state: next, events };
}

function finish(next: StateTower, reason: TowerEndReason, events: TowerEvent[]): void {
  next.status = 'done';
  next.phase = 'done';
  next.endedReason = reason;
  next.fall = null;
  events.push({
    type: 'done',
    reason,
    score: next.score,
    blockCount: next.blockCount,
    bestCombo: next.bestCombo,
    elapsedMs: next.elapsedMs,
  });
}

function resolveLanding(next: StateTower, x: number, events: TowerEvent[]): void {
  const tuning = towerTuning(next.difficulty, next.mode);
  const top = towerTopBlock(next);
  const half = TOWER_BLOCK_W / 2;
  const overlap = overlap1D(x - half, x + half, top.x - top.w / 2, top.x + top.w / 2);
  const dx = Math.round((x - top.x) * 100) / 100;
  next.lastDx = dx;
  if (overlap < tuning.overlapMin) {
    events.push({ type: 'miss', x, dx, overlap: Math.round(overlap * 100) / 100, score: next.score });
    finish(next, 'miss', events);
    return;
  }

  const perfect = Math.abs(dx) <= tuning.perfectWindow;
  const streak = perfect ? next.combo + 1 : 0;
  next.combo = streak;
  if (streak > next.bestCombo) next.bestCombo = streak;
  const rawPoints = perfect ? 30 + Math.min(20, streak * 4) : 10;
  const points = Math.round(rawPoints * tuning.scoreMult);
  const y = top.y - TOWER_BLOCK_H;
  next.blocks.push({ x, y, w: TOWER_BLOCK_W, h: TOWER_BLOCK_H, perfect });
  next.blockCount = next.blocks.length - 1;
  next.score += points;
  next.lastPerfect = perfect;
  next.lastPoints = points;
  next.lean = towerLean(next);
  events.push({
    type: 'land',
    x,
    dx,
    perfect,
    points,
    score: next.score,
    lean: next.lean,
    blockCount: next.blockCount,
    combo: next.combo,
  });

  if (Math.abs(next.lean) > tuning.maxLean) {
    events.push({ type: 'topple', lean: next.lean, maxLean: tuning.maxLean, score: next.score, blockCount: next.blockCount });
    finish(next, 'topple', events);
    return;
  }
  if (next.blockCount >= TOWER_MAX_BLOCKS) {
    next.score += 100;
    events.push({ type: 'crown', score: next.score, blockCount: next.blockCount });
    finish(next, 'crown', events);
    return;
  }
  next.phase = 'aim';
  next.fall = null;
}

export function tickTower(state: StateTower, dtMs: number): TowerStep {
  const next = cloneStateTower(state);
  const events: TowerEvent[] = [];
  if (next.status !== 'playing') return { state: next, events };
  const dt = clamp(dtMs, 0, 50);
  if (dt <= 0) return { state: next, events };
  const tuning = towerTuning(next.difficulty, next.mode);
  next.elapsedMs += dt;

  // The crane keeps sweeping while a block falls so the next drop needs fresh timing.
  const crane = stepPingPong(next.craneX, next.craneDir, tuning.speed, dt, TOWER_CRANE_MIN_X, TOWER_CRANE_MAX_X);
  next.craneX = crane.pos;
  next.craneDir = crane.dir;

  if (next.phase === 'fall' && next.fall) {
    const top = towerTopBlock(next);
    const targetY = top.y - TOWER_BLOCK_H;
    const body = stepBodyY(next.fall.y, next.fall.vy, TOWER_FALL_ACCEL, dt, { maxAbsVy: 1100 });
    next.fall.y = body.y;
    next.fall.vy = body.vy;
    if (next.fall.y >= targetY) {
      next.fall.y = targetY;
      const x = next.fall.x;
      resolveLanding(next, x, events);
    }
  }
  return { state: next, events };
}

function checksumTower(s: StateTower): string {
  const parts = [
    'tower1',
    s.status,
    s.endedReason ?? '-',
    s.phase,
    Math.round(s.craneX * 100),
    s.craneDir,
    s.fall ? `${Math.round(s.fall.x * 100)},${Math.round(s.fall.y)}` : '-',
    s.blockCount,
    s.score,
    s.combo,
    s.bestCombo,
    Math.round(s.lean * 100),
    s.blocks.map((b) => `${Math.round(b.x * 10)}`).join(','),
  ];
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const towerKernel: GameKernel<StateTower, CommandTower, TowerEvent, ConfigTower> = {
  id: 'arcade-tower',
  version: '1.0.0',
  mode: 'real-time',
  createInitialState: (seed, config) => createStateTower(seed, config),
  dispatch: (state, command) => dispatchTower(state, command),
  tick: (state, dtMs) => tickTower(state, dtMs),
  isTerminal: (state) => state.status === 'done',
  score: (state) => state.score,
  checksum: (state) => checksumTower(state),
};