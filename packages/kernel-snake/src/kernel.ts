import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandSnake,
  ConfigSnake,
  EventSnake,
  SnakeDeathReason,
  SnakeDir,
  SnakeSpeed,
  StateSnake,
} from './types';

export const KERNEL_ID = 'arcade-snake';
export const KERNEL_VERSION = '1.0.0';

export const MIN_SIZE = 12;
export const MAX_SIZE = 24;
export const DEFAULT_SIZE = 16;

export const SPEED_MS: Record<SnakeSpeed, number> = { slow: 220, normal: 160, fast: 110 };
export const FOOD_SCORE = 10;

export function normalizeConfigSnake(config: ConfigSnake | undefined): {
  size: number;
  speed: SnakeSpeed;
  wrap: boolean;
} {
  const rawSize = Number(config?.size);
  const size = Number.isFinite(rawSize) ? Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(rawSize))) : DEFAULT_SIZE;
  const s = config?.speed;
  const speed: SnakeSpeed = s === 'slow' || s === 'fast' ? s : 'normal';
  return { size, speed, wrap: config?.wrap === true };
}

const DIR_VECTORS: Record<SnakeDir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

function isOpposite(a: SnakeDir, b: SnakeDir): boolean {
  return DIR_VECTORS[a][0] + DIR_VECTORS[b][0] === 0 && DIR_VECTORS[a][1] + DIR_VECTORS[b][1] === 0;
}

function spawnFood(rng: Rng, size: number, body: readonly number[]): number {
  const occupied = new Set(body);
  const free: number[] = [];
  for (let i = 0; i < size * size; i++) if (!occupied.has(i)) free.push(i);
  if (free.length === 0) return -1;
  return rng.pick(free);
}

function createInitialState(seed: number, config: ConfigSnake = {}): StateSnake {
  const cfg = normalizeConfigSnake(config);
  const rng = new Rng(seed);
  const mid = Math.floor(cfg.size / 2);
  const head = mid * cfg.size + mid;
  const body = [head, head - 1, head - 2];
  const food = spawnFood(rng, cfg.size, body);
  return {
    size: cfg.size,
    stepMs: SPEED_MS[cfg.speed],
    wrap: cfg.wrap,
    body,
    dir: 'right',
    queue: [],
    food,
    score: 0,
    eaten: 0,
    accMs: 0,
    status: 'playing',
    rngState: rng.state,
  };
}

function dispatch(state: StateSnake, command: CommandSnake): StepResult<StateSnake, EventSnake> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const dir = command.dir;
  if (dir !== 'up' && dir !== 'down' && dir !== 'left' && dir !== 'right') {
    return { state, events: [{ type: 'invalid' }] };
  }
  if (state.queue.length >= 2) return { state, events: [{ type: 'invalid' }] };
  const effective = state.queue.length > 0 ? (state.queue[state.queue.length - 1] as SnakeDir) : state.dir;
  if (dir === effective || isOpposite(dir, effective)) return { state, events: [{ type: 'invalid' }] };
  return {
    state: { ...state, queue: [...state.queue, dir] },
    events: [{ type: 'turn', dir }],
  };
}

function tick(state: StateSnake, dtMs: number): StepResult<StateSnake, EventSnake> {
  if (state.status !== 'playing' || !(dtMs > 0)) return { state, events: [] };
  const events: EventSnake[] = [];
  let cur = state;
  let accMs = cur.accMs + dtMs;
  let guard = 0;

  while (accMs >= cur.stepMs && cur.status === 'playing' && guard < 10000) {
    guard++;
    accMs -= cur.stepMs;

    const dir = cur.queue.length > 0 ? (cur.queue[0] as SnakeDir) : cur.dir;
    const queue = cur.queue.length > 0 ? cur.queue.slice(1) : cur.queue;
    const head = cur.body[0] as number;
    const headRow = Math.floor(head / cur.size);
    const headCol = head % cur.size;
    const [dx, dy] = DIR_VECTORS[dir];
    let nr = headRow + dy;
    let nc = headCol + dx;

    if (cur.wrap) {
      nr = (nr + cur.size) % cur.size;
      nc = (nc + cur.size) % cur.size;
    } else if (nr < 0 || nr >= cur.size || nc < 0 || nc >= cur.size) {
      events.push({ type: 'die', reason: 'wall' satisfies SnakeDeathReason, head });
      cur = { ...cur, dir, queue, accMs: 0, status: 'over' };
      accMs = 0;
      break;
    }

    const newHead = nr * cur.size + nc;
    const eating = newHead === cur.food && cur.food !== -1;
    const tail = cur.body[cur.body.length - 1] as number;
    const hitsBody = cur.body.includes(newHead);
    if (hitsBody && !(newHead === tail && !eating)) {
      events.push({ type: 'die', reason: 'self' satisfies SnakeDeathReason, head: newHead });
      cur = { ...cur, dir, queue, accMs: 0, status: 'over' };
      accMs = 0;
      break;
    }

    if (eating) {
      const body = [newHead, ...cur.body];
      const rng = new Rng(cur.rngState);
      const food = spawnFood(rng, cur.size, body);
      const score = cur.score + FOOD_SCORE;
      events.push({ type: 'step', head: newHead, tail: null, dir });
      events.push({ type: 'eat', head: newHead, food: cur.food, score });
      cur = {
        ...cur,
        dir,
        queue,
        body,
        food,
        score,
        eaten: cur.eaten + 1,
        rngState: rng.state,
        // Board full (no free cell left): nothing more to collect, treat as finished.
        status: food === -1 ? 'over' : 'playing',
        ...(food === -1 ? { accMs: 0 } : {}),
      };
    } else {
      const body = [newHead, ...cur.body.slice(0, -1)];
      events.push({ type: 'step', head: newHead, tail, dir });
      cur = { ...cur, dir, queue, body };
    }
  }

  if (cur.status === 'playing') cur = { ...cur, accMs };
  return { state: cur, events };
}

function checksum(state: StateSnake): string {
  return fnv1a(
    JSON.stringify({
      size: state.size,
      stepMs: state.stepMs,
      wrap: state.wrap,
      body: state.body.join(','),
      dir: state.dir,
      queue: state.queue.join(','),
      food: state.food,
      score: state.score,
      eaten: state.eaten,
      accMs: state.accMs,
      status: state.status,
      rngState: state.rngState,
    }),
  );
}

export const kernelSnake: GameKernel<StateSnake, CommandSnake, EventSnake, ConfigSnake> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',
  createInitialState,
  dispatch,
  tick,
  isTerminal: (state: StateSnake) => state.status === 'over',
  score: (state) => state.score,
  checksum,
};