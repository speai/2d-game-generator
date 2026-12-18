import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import {
  WHACK_COLS,
  type ActiveCritter,
  type CommandWhack,
  type ConfigWhack,
  type EventWhack,
  type StateWhack,
  type WhackDifficulty,
  type WhackKind,
} from './types';

export const KERNEL_ID = 'arcade-whack';
export const KERNEL_VERSION = '1.0.0';

interface DifficultyPreset {
  /** Base ms between spawns (shrinks slightly as the round progresses). */
  spawnEveryMs: number;
  ttlMoleMs: number;
  ttlGoldMs: number;
  ttlBombMs: number;
  maxConcurrent: number;
  bombChance: number;
  goldChance: number;
}

const PRESETS: Record<WhackDifficulty, DifficultyPreset> = {
  easy: {
    spawnEveryMs: 900,
    ttlMoleMs: 1700,
    ttlGoldMs: 1300,
    ttlBombMs: 1600,
    maxConcurrent: 1,
    bombChance: 0.04,
    goldChance: 0.08,
  },
  normal: {
    spawnEveryMs: 640,
    ttlMoleMs: 1250,
    ttlGoldMs: 1000,
    ttlBombMs: 1300,
    maxConcurrent: 2,
    bombChance: 0.1,
    goldChance: 0.08,
  },
  hard: {
    spawnEveryMs: 430,
    ttlMoleMs: 900,
    ttlGoldMs: 750,
    ttlBombMs: 1000,
    maxConcurrent: 3,
    bombChance: 0.16,
    goldChance: 0.09,
  },
};

const DEFAULT_HOLES = 9;
const MIN_HOLES = 6;
const MAX_HOLES = 12;
const DEFAULT_DURATION_MS = 30_000;
const MIN_DURATION_MS = 10_000;
const MAX_DURATION_MS = 120_000;
/** Small simulation slice so results don't depend on frame rate. */
const SLICE_MS = 25;
const FIRST_SPAWN_MS = 700;
const RETRY_WHEN_BLOCKED_MS = 120;
const MAX_COMBO_BONUS_STEPS = 8;
const GOLD_BASE = 30;
const MOLE_BASE = 10;
const BOMB_PENALTY = 20;

/** Clamp/normalize untrusted config (from JSON, window config or generator). */
export function normalizeConfig(config: ConfigWhack | undefined): {
  holes: number;
  durationMs: number;
  difficulty: WhackDifficulty;
} {
  const rawHoles = Number(config?.holes);
  const holes = Number.isFinite(rawHoles) && rawHoles > 0
    ? Math.min(MAX_HOLES, Math.max(MIN_HOLES, Math.round(rawHoles / WHACK_COLS) * WHACK_COLS))
    : DEFAULT_HOLES;
  const rawDuration = Number(config?.durationMs);
  const durationMs = Number.isFinite(rawDuration) && rawDuration > 0
    ? Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, Math.round(rawDuration)))
    : DEFAULT_DURATION_MS;
  const difficulty: WhackDifficulty =
    config?.difficulty === 'easy' || config?.difficulty === 'hard' ? config.difficulty : 'normal';
  return { holes, durationMs, difficulty };
}

function pickKind(rng: Rng, preset: DifficultyPreset): WhackKind {
  const roll = rng.next();
  if (roll < preset.bombChance) return 'bomb';
  if (roll < preset.bombChance + preset.goldChance) return 'gold';
  return 'mole';
}

function ttlFor(kind: WhackKind, preset: DifficultyPreset): number {
  return kind === 'mole' ? preset.ttlMoleMs : kind === 'gold' ? preset.ttlGoldMs : preset.ttlBombMs;
}

/** Base spawn interval with a gentle ramp toward the end of the round and ±15% jitter. */
function nextSpawnDelay(rng: Rng, preset: DifficultyPreset, elapsedMs: number, durationMs: number): number {
  const progress = Math.min(1, Math.max(0, elapsedMs / durationMs));
  const ramp = 1 - 0.28 * progress;
  const jitter = 0.85 + rng.next() * 0.3;
  return Math.max(220, Math.round(preset.spawnEveryMs * ramp * jitter));
}

function createInitialState(seed: number, config: ConfigWhack = {}): StateWhack {
  const cfg = normalizeConfig(config);
  return {
    holes: cfg.holes,
    durationMs: cfg.durationMs,
    elapsedMs: 0,
    difficulty: cfg.difficulty,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    escaped: 0,
    bombsHit: 0,
    active: [],
    nextId: 1,
    spawnInMs: FIRST_SPAWN_MS,
    rngState: new Rng(seed).state,
    status: 'playing',
  };
}

function tick(state: StateWhack, dtMs: number): StepResult<StateWhack, EventWhack> {
  const events: EventWhack[] = [];
  if (state.status !== 'playing') return { state, events };
  if (!Number.isFinite(dtMs) || dtMs <= 0) return { state, events };

  const preset = PRESETS[state.difficulty];
  const rng = new Rng(0);
  rng.state = state.rngState;

  let remaining = Math.min(dtMs, state.durationMs * 2);
  let elapsed = state.elapsedMs;
  let score = state.score;
  let combo = state.combo;
  let bestCombo = state.bestCombo;
  let hits = state.hits;
  let escaped = state.escaped;
  let bombsHit = state.bombsHit;
  let active: ActiveCritter[] = [...state.active];
  let nextId = state.nextId;
  let spawnInMs = state.spawnInMs;
  let gameover = false;

  while (remaining > 0) {
    const timeLeft = state.durationMs - elapsed;
    if (timeLeft <= 0) {
      gameover = true;
      break;
    }
    const step = Math.min(remaining, timeLeft, SLICE_MS);
    remaining -= step;
    elapsed += step;

    // 1) Age active critters; let expired moles/gold escape.
    if (active.length > 0) {
      const survivors: ActiveCritter[] = [];
      for (const critter of active) {
        const left = critter.remainingMs - step;
        if (left > 0) {
          survivors.push(left === critter.remainingMs ? critter : { ...critter, remainingMs: left });
        } else if (critter.kind === 'mole' || critter.kind === 'gold') {
          escaped += 1;
          combo = 0;
          events.push({ type: 'escape', id: critter.id, hole: critter.hole, kind: critter.kind });
        }
      }
      active = survivors;
    }

    // 2) Spawner: spawn at most one critter until the next interval elapses.
    spawnInMs -= step;
    if (spawnInMs <= 0 && elapsed < state.durationMs) {
      const occupied = new Set(active.map((c) => c.hole));
      const freeHoles: number[] = [];
      for (let h = 0; h < state.holes; h++) if (!occupied.has(h)) freeHoles.push(h);

      if (active.length < preset.maxConcurrent && freeHoles.length > 0) {
        const kind = pickKind(rng, preset);
        const ttlMs = ttlFor(kind, preset);
        const hole = freeHoles[rng.int(0, freeHoles.length)] as number;
        const critter: ActiveCritter = { id: nextId++, hole, kind, remainingMs: ttlMs, ttlMs };
        active = [...active, critter];
        events.push({ type: 'spawn', id: critter.id, hole, kind });
        spawnInMs += nextSpawnDelay(rng, preset, elapsed, state.durationMs);
      } else {
        spawnInMs = RETRY_WHEN_BLOCKED_MS;
      }
    }

    if (elapsed >= state.durationMs) {
      gameover = true;
      break;
    }
  }

  if (gameover) {
    active = [];
    events.push({ type: 'gameover', score });
  }

  const next: StateWhack = {
    ...state,
    elapsedMs: Math.min(elapsed, state.durationMs),
    score,
    combo,
    bestCombo,
    hits,
    escaped,
    bombsHit,
    active,
    nextId,
    spawnInMs: Math.max(0, spawnInMs),
    rngState: rng.state,
    status: gameover ? 'over' : state.status,
  };
  return { state: next, events };
}

function dispatch(state: StateWhack, command: CommandWhack): StepResult<StateWhack, EventWhack> {
  if (state.status !== 'playing' || command.type !== 'hit') {
    return { state, events: [{ type: 'invalid' }] };
  }
  const hole = command.hole;
  if (!Number.isInteger(hole) || hole < 0 || hole >= state.holes) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const index = state.active.findIndex((c) => c.hole === hole);
  if (index < 0) {
    // Empty swing: breaks the combo, but only costs a turn if there was a combo.
    if (state.combo === 0) return { state, events: [{ type: 'invalid' }] };
    return { state: { ...state, combo: 0 }, events: [{ type: 'miss', hole }] };
  }

  const critter = state.active[index] as ActiveCritter;
  const active = state.active.filter((_, i) => i !== index);

  if (critter.kind === 'bomb') {
    const score = Math.max(0, state.score - BOMB_PENALTY);
    return {
      state: { ...state, active, score, combo: 0, bombsHit: state.bombsHit + 1 },
      events: [{ type: 'bomb', id: critter.id, hole, penalty: BOMB_PENALTY, score }],
    };
  }

  const combo = state.combo + 1;
  const bonus = Math.min(state.combo, MAX_COMBO_BONUS_STEPS) * 2;
  const gained = (critter.kind === 'gold' ? GOLD_BASE : MOLE_BASE) + bonus;
  const score = state.score + gained;
  return {
    state: {
      ...state,
      active,
      score,
      combo,
      bestCombo: Math.max(state.bestCombo, combo),
      hits: state.hits + 1,
    },
    events: [{ type: 'hit', id: critter.id, hole, kind: critter.kind, gained, score, combo }],
  };
}

function checksum(state: StateWhack): string {
  return fnv1a(
    JSON.stringify({
      holes: state.holes,
      durationMs: state.durationMs,
      elapsedMs: state.elapsedMs,
      difficulty: state.difficulty,
      score: state.score,
      combo: state.combo,
      bestCombo: state.bestCombo,
      hits: state.hits,
      escaped: state.escaped,
      bombsHit: state.bombsHit,
      active: state.active.map((c) => [c.id, c.hole, c.kind, c.remainingMs]),
      nextId: state.nextId,
      spawnInMs: state.spawnInMs,
      rngState: state.rngState,
      status: state.status,
    }),
  );
}

export const kernelWhack: GameKernel<StateWhack, CommandWhack, EventWhack, ConfigWhack> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',
  createInitialState,
  dispatch,
  tick,
  isTerminal: (state) => state.status === 'over',
  score: (state) => state.score,
  checksum,
};