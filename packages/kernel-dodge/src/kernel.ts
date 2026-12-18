import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandDodge,
  ConfigDodge,
  DodgeDeathCause,
  DodgeDifficulty,
  DodgePipe,
  DodgeStatus,
  EventDodge,
  StateDodge,
} from './types';

export const KERNEL_ID = 'arcade-dodge';
export const KERNEL_VERSION = '1.0.0';

/** World units (logical px). The app scales the canvas to the actual viewport. */
export const WORLD_W = 360;
export const WORLD_H = 600;
export const BIRD_X = 90;
export const BIRD_R = 14;
export const GROUND_H = 28;
export const GROUND_Y = WORLD_H - GROUND_H;
export const PIPE_W = 64;
export const SLICE_MS = 10;
/** Free vertical margin kept above gaps and below the top edge. */
export const GAP_MARGIN_TOP = 48;
export const GAP_MARGIN_BOTTOM = 40;

export interface DodgePreset {
  readonly gravity: number;
  readonly flapVy: number;
  /** Horizontal scroll speed, px/s. */
  readonly speed: number;
  /** Gap size, world units. */
  readonly gapH: number;
  /** Horizontal distance between consecutive pipes, world units. */
  readonly spacing: number;
  /** Distance before the first pipe spawns after starting. */
  readonly firstDelay: number;
}

export const DODGE_PRESETS: Record<DodgeDifficulty, DodgePreset> = {
  easy: { gravity: 1400, flapVy: -440, speed: 160, gapH: 200, spacing: 230, firstDelay: 300 },
  normal: { gravity: 1600, flapVy: -470, speed: 190, gapH: 170, spacing: 225, firstDelay: 260 },
  hard: { gravity: 1800, flapVy: -500, speed: 230, gapH: 140, spacing: 220, firstDelay: 230 },
};

export function normalizeConfigDodge(config: ConfigDodge | undefined): DodgeDifficulty {
  const d = config?.difficulty;
  return d === 'easy' || d === 'hard' ? d : 'normal';
}

function createInitialState(seed: number, config: ConfigDodge = {}): StateDodge {
  const difficulty = normalizeConfigDodge(config);
  const preset = DODGE_PRESETS[difficulty];
  const rng = new Rng(seed);
  return {
    difficulty,
    y: (GROUND_Y + GAP_MARGIN_TOP) / 2,
    vy: 0,
    pipes: [],
    nextPipeId: 1,
    distanceToSpawn: preset.firstDelay,
    score: 0,
    elapsedMs: 0,
    status: 'waiting',
    rngState: rng.state,
  };
}

function circleHitsRect(cx: number, cy: number, r: number, x: number, y: number, w: number, h: number): boolean {
  const nx = Math.max(x, Math.min(cx, x + w));
  const ny = Math.max(y, Math.min(cy, y + h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

function hitsPipe(y: number, pipe: DodgePipe): boolean {
  if (BIRD_X + BIRD_R <= pipe.x || BIRD_X - BIRD_R >= pipe.x + PIPE_W) return false;
  // Top pipe spans [0, gapY], bottom pipe spans [gapY + gapH, GROUND_Y].
  if (circleHitsRect(BIRD_X, y, BIRD_R, pipe.x, -1000, PIPE_W, pipe.gapY + 1000)) return true;
  const bottomTop = pipe.gapY + pipe.gapH;
  return circleHitsRect(BIRD_X, y, BIRD_R, pipe.x, bottomTop, PIPE_W, GROUND_Y - bottomTop);
}

function dispatch(state: StateDodge, command: CommandDodge): StepResult<StateDodge, EventDodge> {
  if (command.type !== 'flap' || state.status === 'over') return { state, events: [{ type: 'invalid' }] };
  const preset = DODGE_PRESETS[state.difficulty];
  const vy = preset.flapVy;
  const status: DodgeStatus = state.status === 'waiting' ? 'playing' : state.status;
  return {
    state: { ...state, vy, status },
    events: [{ type: 'flap', y: state.y, vy }],
  };
}

function tick(state: StateDodge, dtMs: number): StepResult<StateDodge, EventDodge> {
  if (state.status !== 'playing' || !(dtMs > 0)) return { state, events: [] };
  const preset = DODGE_PRESETS[state.difficulty];
  const events: EventDodge[] = [];
  const rng = new Rng(state.rngState);

  let y = state.y;
  let vy = state.vy;
  let score = state.score;
  let nextPipeId = state.nextPipeId;
  let distanceToSpawn = state.distanceToSpawn;
  let pipes: DodgePipe[] = state.pipes.slice();
  let elapsedMs = state.elapsedMs;
  let status: DodgeStatus = 'playing';
  let died: DodgeDeathCause | null = null;

  // Integrate in slices of at most SLICE_MS for frame-rate independent physics.
  let remaining = dtMs;
  while (remaining > 0 && status === 'playing') {
    const slice = Math.min(SLICE_MS, remaining);
    remaining -= slice;
    elapsedMs += slice;
    const dt = slice / 1000;

    // Bird physics.
    vy += preset.gravity * dt;
    y += vy * dt;
    if (y < BIRD_R) {
      y = BIRD_R;
      vy = Math.max(0, vy);
    }
    if (y + BIRD_R >= GROUND_Y) {
      y = GROUND_Y - BIRD_R;
      died = 'ground';
      break;
    }

    // Scroll the world.
    const dx = preset.speed * dt;
    if (pipes.length > 0) {
      pipes = pipes.map((p) => (p.x > -PIPE_W - 40 ? { ...p, x: p.x - dx } : p));
    }
    distanceToSpawn -= dx;
    let guard = 0;
    while (distanceToSpawn <= 0 && guard < 8) {
      guard++;
      const gapY = rng.int(GAP_MARGIN_TOP, GROUND_Y - GAP_MARGIN_BOTTOM - preset.gapH + 1);
      pipes.push({ id: nextPipeId, x: WORLD_W + distanceToSpawn, gapY, gapH: preset.gapH, scored: false });
      nextPipeId += 1;
      distanceToSpawn += preset.spacing;
    }
    pipes = pipes.filter((p) => p.x + PIPE_W > -60);

    // Scoring: pipe has fully passed the bird's beak line.
    for (let i = 0; i < pipes.length; i++) {
      const p = pipes[i] as DodgePipe;
      if (!p.scored && p.x + PIPE_W < BIRD_X) {
        pipes[i] = { ...p, scored: true };
        score += 1;
        events.push({ type: 'score', pipeId: p.id, score });
      }
    }

    // Collisions.
    for (const p of pipes) {
      if (hitsPipe(y, p)) {
        died = 'pipe';
        break;
      }
    }
  }

  const rngState = rng.state;

  if (died) {
    status = 'over';
    events.push({ type: 'die', cause: died, y });
  }

  const next: StateDodge = {
    ...state,
    y,
    vy,
    pipes,
    nextPipeId,
    distanceToSpawn,
    score,
    elapsedMs,
    status,
    rngState,
  };
  return { state: next, events };
}

function checksum(state: StateDodge): string {
  return fnv1a(
    JSON.stringify({
      difficulty: state.difficulty,
      y: state.y,
      vy: state.vy,
      pipes: state.pipes.map((p) => `${p.id}:${p.x}:${p.gapY}:${p.gapH}:${p.scored ? 1 : 0}`).join('|'),
      nextPipeId: state.nextPipeId,
      distanceToSpawn: state.distanceToSpawn,
      score: state.score,
      elapsedMs: state.elapsedMs,
      status: state.status,
      rngState: state.rngState,
    }),
  );
}

export const kernelDodge: GameKernel<StateDodge, CommandDodge, EventDodge, ConfigDodge> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',
  createInitialState,
  dispatch,
  tick,
  isTerminal: (state: StateDodge) => state.status === 'over',
  score: (state) => state.score,
  checksum,
};