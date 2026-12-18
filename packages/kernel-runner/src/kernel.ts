import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandRunner,
  ConfigRunner,
  EventRunner,
  NormalizedRunnerConfig,
  RunnerDensity,
  RunnerObstacle,
  RunnerObstacleKind,
  RunnerSpeed,
  StateRunner,
} from './types';

export const KERNEL_ID = 'runner';
export const KERNEL_VERSION = '1.0.0';
export const WORLD_W = 360;
export const WORLD_H = 600;
export const GROUND_Y = 500;
export const PLAYER_X = 84;
export const PLAYER_W = 30;
export const PLAYER_H = 42;
export const SLIDE_H = 22;
export const SLIDE_MS = 520;
export const GRAVITY = 2400;
export const JUMP_VY = -720;
export const DOUBLE_VY = -640;
export const BASE_SPEED = 300;
export const SPEED_WALL_MS = 90000;
export const RAMP_MAX = 0.85;
export const SCORE_PX = 10;
export const COIN_POINTS = 50;
export const COIN_RADIUS = 10;

export const SPIKE_W = 24;
export const SPIKE_H = 34;
export const BLOCK_W = 36;
export const BLOCK_H = 50;
export const BIRD_W = 34;
export const BIRD_H = 32;
export const BIRD_Y = GROUND_Y - 62;

export const SPEED_MULTIPLIER: Readonly<Record<RunnerSpeed, number>> = { easy: 0.82, normal: 1, hard: 1.22 };
export const DENSITY_MULTIPLIER: Readonly<Record<RunnerDensity, number>> = { sparse: 1.35, normal: 1, dense: 0.72 };
export const BIRD_UNLOCK_MS = 5000;

export function normalizeConfigRunner(config: ConfigRunner = {}): NormalizedRunnerConfig {
  const speed: RunnerSpeed = config.speed === 'easy' || config.speed === 'hard' ? config.speed : 'normal';
  const density: RunnerDensity = config.density === 'sparse' || config.density === 'dense' ? config.density : 'normal';
  const doubleJump = config.doubleJump !== false;
  return {
    speed,
    density,
    doubleJump,
    speedMul: SPEED_MULTIPLIER[speed],
    densityMul: DENSITY_MULTIPLIER[density],
  };
}

/** Current scroll speed after the time ramp. */
export function speedAt(elapsedMs: number, speedMul: number): number {
  const ramp = Math.min(RAMP_MAX, (Math.max(0, elapsedMs) / SPEED_WALL_MS) * RAMP_MAX);
  return BASE_SPEED * speedMul * (1 + ramp);
}

/** Player collision box (slightly forgiving margins are applied at collision time). */
export function playerRect(state: StateRunner): { x: number; y: number; w: number; h: number } {
  const sliding = state.slideMs > 0 && state.onGround;
  const h = sliding ? SLIDE_H : PLAYER_H;
  const w = sliding ? PLAYER_W + 6 : PLAYER_W;
  const x = sliding ? PLAYER_X - 3 : PLAYER_X;
  return { x, y: state.py - h, w, h };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function obstacleBox(o: { x: number; y: number; w: number; h: number }): Rect {
  return { x: o.x, y: o.y, w: o.w, h: o.h };
}

/** Forgiving AABB overlap: both boxes are shrunk a little so near-misses feel fair. */
export function overlaps(a: Rect, b: Rect, shrink = 4): boolean {
  const ax1 = a.x + shrink;
  const ay1 = a.y + shrink;
  const ax2 = a.x + a.w - shrink;
  const ay2 = a.y + a.h - shrink;
  const bx1 = b.x + shrink;
  const by1 = b.y + shrink;
  const bx2 = b.x + b.w - shrink;
  const by2 = b.y + b.h - shrink;
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

function pickObstacle(rng: Rng, elapsedMs: number): RunnerObstacleKind {
  const roll = rng.next();
  if (elapsedMs >= BIRD_UNLOCK_MS && roll < 0.3) return 'bird';
  return roll < 0.62 ? 'spike' : 'block';
}

function makeObstacle(id: number, kind: RunnerObstacleKind, x: number): RunnerObstacle {
  if (kind === 'spike') return { id, kind, x, y: GROUND_Y - SPIKE_H, w: SPIKE_W, h: SPIKE_H };
  if (kind === 'block') return { id, kind, x, y: GROUND_Y - BLOCK_H, w: BLOCK_W, h: BLOCK_H };
  return { id, kind, x, y: BIRD_Y, w: BIRD_W, h: BIRD_H };
}

function checksumOf(s: StateRunner): string {
  const obs = s.obstacles.map((o) => `${o.id}:${o.kind}:${o.x.toFixed(1)}`);
  const coins = s.coinItems.map((c) => `${c.id}:${c.x.toFixed(1)}:${c.y.toFixed(1)}`);
  return fnv1a(
    JSON.stringify({
      st: s.status,
      py: s.py.toFixed(1),
      vy: s.vy.toFixed(1),
      g: s.onGround,
      j: s.jumps,
      sl: s.slideMs.toFixed(1),
      d: s.distance.toFixed(1),
      sc: s.score,
      c: s.coins,
      o: obs,
      k: coins,
      no: s.nextObstacleInPx.toFixed(1),
      nc: s.nextCoinInPx.toFixed(1),
      rng: s.rngState,
      nid: s.nextId,
    }),
  );
}

export const kernelRunner: GameKernel<StateRunner, CommandRunner, EventRunner, ConfigRunner> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(seed: number, config?: ConfigRunner): StateRunner {
    const cfg = normalizeConfigRunner(config);
    const rng = new Rng(seed);
    const rngState = rng.state;
    return {
      speed: cfg.speed,
      density: cfg.density,
      doubleJump: cfg.doubleJump,
      status: 'playing',
      speedPx: speedAt(0, cfg.speedMul),
      py: GROUND_Y,
      vy: 0,
      onGround: true,
      jumps: 0,
      slideMs: 0,
      distance: 0,
      score: 0,
      coins: 0,
      coinScore: 0,
      obstacles: [],
      coinItems: [],
      nextObstacleInPx: 460,
      nextCoinInPx: 720,
      nextId: 1,
      elapsedMs: 0,
      rngState,
    };
  },

  dispatch(state: StateRunner, command: CommandRunner): StepResult<StateRunner, EventRunner> {
    if (state.status !== 'playing') {
      return { state, events: [{ type: 'invalid', reason: 'finished' }] };
    }
    if (command.type === 'jump') {
      const maxJumps = state.doubleJump ? 2 : 1;
      if (state.jumps >= maxJumps) {
        return { state, events: [] };
      }
      const isDouble = state.jumps > 0;
      const vy = isDouble ? DOUBLE_VY : JUMP_VY;
      const next: StateRunner = {
        ...state,
        vy,
        onGround: false,
        jumps: state.jumps + 1,
        slideMs: 0,
      };
      return { state: next, events: [{ type: 'jump', double: isDouble }] };
    }
    if (command.type === 'slide') {
      const next: StateRunner = {
        ...state,
        slideMs: SLIDE_MS,
        vy: state.onGround ? state.vy : Math.max(state.vy, 900),
      };
      return { state: next, events: [{ type: 'slide' }] };
    }
    return { state, events: [] };
  },

  tick(state: StateRunner, dtMs: number): StepResult<StateRunner, EventRunner> {
    if (state.status !== 'playing') return { state, events: [] };
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    const dt = Math.min(dtMs, 50);
    const events: EventRunner[] = [];
    const rng = new Rng(state.rngState);

    let py = state.py;
    let vy = state.vy;
    let onGround = state.onGround;
    let jumps = state.jumps;
    let slideMs = state.slideMs;
    let distance = state.distance;
    let coinScore = state.coinScore;
    let coins = state.coins;
    let nextObstacleInPx = state.nextObstacleInPx;
    let nextCoinInPx = state.nextCoinInPx;
    let nextId = state.nextId;
    let elapsedMs = state.elapsedMs;
    let speedPx = state.speedPx;
    let status: StateRunner['status'] = 'playing';
    const slotSpeed = SPEED_MULTIPLIER[state.speed];
    const densityMul = DENSITY_MULTIPLIER[state.density];
    let obstacles: RunnerObstacle[] = state.obstacles.map((o) => ({ ...o }));
    let coinItems = state.coinItems.map((c) => ({ ...c }));

    const steps = Math.max(1, Math.ceil(dt / 8));
    const hMs = dt / steps;
    const h = hMs / 1000;

    for (let s = 0; s < steps && status === 'playing'; s++) {
      elapsedMs += hMs;
      speedPx = speedAt(elapsedMs, slotSpeed);
      const dx = speedPx * h;
      distance += dx;

      // Player vertical physics.
      if (slideMs > 0) slideMs = Math.max(0, slideMs - hMs);
      if (!onGround) {
        vy += GRAVITY * h;
        py += vy * h;
        if (py >= GROUND_Y) {
          py = GROUND_Y;
          vy = 0;
          onGround = true;
          jumps = 0;
        }
      }

      // Scroll world.
      for (const o of obstacles) o.x -= dx;
      for (const c of coinItems) c.x -= dx;
      obstacles = obstacles.filter((o) => o.x + o.w > -40);
      coinItems = coinItems.filter((c) => c.x > -30);

      // Spawn obstacles.
      nextObstacleInPx -= dx;
      if (nextObstacleInPx <= 0) {
        const kind = pickObstacle(rng, elapsedMs);
        const x = WORLD_W + 24;
        const obs = makeObstacle(nextId++, kind, x);
        obstacles.push(obs);
        events.push({ type: 'spawn', kind, id: obs.id, x });
        const gapBase = 150 + speedPx * 0.55;
        nextObstacleInPx = gapBase * densityMul * (0.85 + rng.next() * 0.45);
      }

      // Spawn coin trails.
      nextCoinInPx -= dx;
      if (nextCoinInPx <= 0) {
        const baseX = WORLD_W + 50;
        const baseY = GROUND_Y - 112;
        for (let i = 0; i < 3; i++) {
          const arc = i === 1 ? 22 : 0;
          coinItems.push({ id: nextId++, x: baseX + i * 38, y: baseY - arc });
        }
        nextCoinInPx = 520 + rng.next() * 460;
      }

      // Coin collection.
      const prect = playerRect({ ...state, py, onGround, slideMs });
      const pr = { x: prect.x - 6, y: prect.y - 6, w: prect.w + 12, h: prect.h + 12 };
      const keptCoins: typeof coinItems = [];
      for (const c of coinItems) {
        const box: Rect = { x: c.x - COIN_RADIUS, y: c.y - COIN_RADIUS, w: COIN_RADIUS * 2, h: COIN_RADIUS * 2 };
        if (overlaps(pr, box, 0)) {
          coins++;
          coinScore += COIN_POINTS;
          events.push({ type: 'coin', x: c.x, y: c.y, gained: COIN_POINTS, score: Math.floor(distance / SCORE_PX) + coinScore });
        } else {
          keptCoins.push(c);
        }
      }
      coinItems = keptCoins;

      // Obstacle collision.
      const hit = obstacles.find((o) => overlaps(prect, obstacleBox(o), 4));
      if (hit) {
        const finalScore = Math.floor(distance / SCORE_PX) + coinScore;
        events.push({ type: 'hit', kind: hit.kind, x: hit.x });
        events.push({ type: 'lose', score: finalScore });
        status = 'lost';
      }
    }

    const score = Math.floor(distance / SCORE_PX) + coinScore;
    const next: StateRunner = {
      ...state,
      status,
      speedPx,
      py,
      vy,
      onGround,
      jumps,
      slideMs,
      distance,
      score,
      coins,
      coinScore,
      obstacles,
      coinItems,
      nextObstacleInPx,
      nextCoinInPx,
      nextId,
      elapsedMs,
      rngState: rng.state,
    };
    return { state: next, events };
  },

  isTerminal(state: StateRunner): boolean {
    return state.status !== 'playing';
  },

  score(state: StateRunner): number {
    return state.score;
  },

  checksum(state: StateRunner): string {
    return checksumOf(state);
  },
};