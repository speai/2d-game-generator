import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandFruitMerge,
  ConfigFruitMerge,
  EventFruitMerge,
  NormalizedFruitMergeConfig,
  StateFruitMerge,
  FruitMergeFruit,
  FruitMergePace,
  FruitMergeStatus,
} from './types';

export const KERNEL_ID = 'fruit-merge';
export const KERNEL_VERSION = '1.0.0';
export const WORLD_W = 360;
export const WORLD_H = 640;
export const WALL_L = 30;
export const WALL_R = 330;
export const FLOOR_Y = 616;
export const DROP_Y = 56;
export const DEATH_Y = 96;
export const GRAVITY = 1500;
export const MAX_LEVEL = 11;

export const FRUIT_RADII: readonly number[] = [0, 14, 19, 25, 32, 40, 49, 59, 70, 82, 95, 108];
export const FRUIT_NAMES: readonly string[] = [
  '',
  '樱桃',
  '草莓',
  '葡萄',
  '不知火',
  '柠檬',
  '苹果',
  '梨',
  '桃子',
  '菠萝',
  '蜜瓜',
  '西瓜',
];
export const FRUIT_EMOJI: readonly string[] = ['', '🍒', '🍓', '🍇', '🍊', '🍋', '🍎', '🍐', '🍑', '🍍', '🍈', '🍉'];
export const FRUIT_COLORS: readonly string[] = [
  '',
  '#e5484d',
  '#ef5f7a',
  '#8b5cf6',
  '#f59e0b',
  '#facc15',
  '#e0433e',
  '#a3c14a',
  '#f49ac2',
  '#e8b339',
  '#b9d98a',
  '#3f9b5a',
];

/** Spawn probability per level 1..4 (classic 42 / 30 / 19 / 9 %). */
export const SPAWN_WEIGHTS: readonly number[] = [0.42, 0.3, 0.19, 0.09];

const PACE_TABLE: Readonly<Record<FruitMergePace, { cooldownMs: number; dangerMs: number }>> = {
  relaxed: { cooldownMs: 520, dangerMs: 3000 },
  normal: { cooldownMs: 380, dangerMs: 2000 },
  brisk: { cooldownMs: 260, dangerMs: 1500 },
};

const SUBSTEP_MS = 4;
const REST_FLOOR = 0.12;
const REST_WALL = 0.2;
const REST_PAIR = 0.06;
const GROUND_FRICTION = 0.86;
const MAX_SPEED = 1500;
const MERGE_SLOP = 0.6;
const MAX_PASSES = 8;

export function normalizeConfigFruitMerge(config: ConfigFruitMerge = {}): NormalizedFruitMergeConfig {
  const pace: FruitMergePace = config.pace === 'relaxed' || config.pace === 'brisk' ? config.pace : 'normal';
  const guide = config.guide !== false;
  const t = PACE_TABLE[pace];
  return { pace, guide, cooldownMs: t.cooldownMs, dangerMs: t.dangerMs };
}

export function fruitRadius(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)));
  return FRUIT_RADII[l] as number;
}

/** Score gained by merging two fruits of `fromLevel` (two watermelons pop for the same table value). */
export function mergePoints(fromLevel: number): number {
  if (fromLevel >= MAX_LEVEL) return 1200;
  const next = fromLevel + 1;
  return (next * (next + 1)) / 2;
}

/** Pick the next spawn level using the weighted table; advances the rng. */
export function pickSpawnLevel(rng: Rng): number {
  const roll = rng.next();
  let acc = 0;
  for (let i = 0; i < SPAWN_WEIGHTS.length; i++) {
    acc += SPAWN_WEIGHTS[i] as number;
    if (roll < acc) return i + 1;
  }
  return 1;
}

export function clampDropX(x: number, level: number): number {
  const r = fruitRadius(level);
  const lo = WALL_L + r;
  const hi = WALL_R - r;
  return Math.max(lo, Math.min(hi, x));
}

function clampSpeed(f: FruitMergeFruit): void {
  if (f.vx > MAX_SPEED) f.vx = MAX_SPEED;
  else if (f.vx < -MAX_SPEED) f.vx = -MAX_SPEED;
  if (f.vy > MAX_SPEED) f.vy = MAX_SPEED;
  else if (f.vy < -MAX_SPEED) f.vy = -MAX_SPEED;
}

function resolveCollisions(fruits: FruitMergeFruit[]): void {
  const n = fruits.length;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < n; i++) {
      const a = fruits[i] as FruitMergeFruit;
      for (let j = i + 1; j < n; j++) {
        const b = fruits[j] as FruitMergeFruit;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rs = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rs * rs) continue;
        const dist = Math.sqrt(d2) || 0.0001;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = rs - dist;
        const ma = a.r * a.r;
        const mb = b.r * b.r;
        const total = ma + mb;
        const shareA = mb / total;
        const shareB = ma / total;
        a.x -= nx * overlap * shareA;
        a.y -= ny * overlap * shareA;
        b.x += nx * overlap * shareB;
        b.y += ny * overlap * shareB;
        const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rvn < 0) {
          const jImp = (-(1 + REST_PAIR) * rvn) / (1 / ma + 1 / mb);
          a.vx -= (nx * jImp) / ma;
          a.vy -= (ny * jImp) / ma;
          b.vx += (nx * jImp) / mb;
          b.vy += (ny * jImp) / mb;
        }
      }
    }
  }
}

interface MergeOutcome {
  fruits: FruitMergeFruit[];
  nextId: number;
  score: number;
  merges: number;
  bestLevel: number;
}

function mergePasses(
  input: FruitMergeFruit[],
  nextIdStart: number,
  scoreStart: number,
  mergesStart: number,
  bestLevelStart: number,
  events: EventFruitMerge[],
): MergeOutcome {
  let fruits = input;
  let nextId = nextIdStart;
  let score = scoreStart;
  let merges = mergesStart;
  let bestLevel = bestLevelStart;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let merged = false;
    outer: for (let i = 0; i < fruits.length; i++) {
      const a = fruits[i] as FruitMergeFruit;
      for (let j = i + 1; j < fruits.length; j++) {
        const b = fruits[j] as FruitMergeFruit;
        if (a.level !== b.level) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rs = a.r + b.r;
        if (dx * dx + dy * dy >= (rs - MERGE_SLOP) * (rs - MERGE_SLOP)) continue;
        const from = a.level;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const gained = mergePoints(from);
        const newLevel = from >= MAX_LEVEL ? 0 : from + 1;
        score += gained;
        merges++;
        const rest = fruits.filter((_, k) => k !== i && k !== j);
        if (newLevel > 0) {
          const nr = fruitRadius(newLevel);
          const nx = clampDropX(mx, newLevel);
          const ny = Math.min(my, FLOOR_Y - nr);
          const created: FruitMergeFruit = {
            id: nextId++,
            level: newLevel,
            x: nx,
            y: Math.max(nr, ny),
            vx: (a.vx + b.vx) / 2,
            vy: (a.vy + b.vy) / 2 - 50,
            r: nr,
          };
          rest.push(created);
          bestLevel = Math.max(bestLevel, newLevel);
        }
        events.push({ type: 'merge', x: mx, y: my, level: from, newLevel, gained, score });
        fruits = rest;
        merged = true;
        break outer;
      }
    }
    if (!merged) break;
  }
  return { fruits, nextId, score, merges, bestLevel };
}

function checksumOf(s: StateFruitMerge): string {
  const fruits = s.fruits.map((f) => `${f.id}:${f.level}:${f.x.toFixed(1)}:${f.y.toFixed(1)}:${f.vx.toFixed(1)}:${f.vy.toFixed(1)}`);
  return fnv1a(
    JSON.stringify({
      st: s.status,
      fr: fruits,
      cur: s.current,
      nxt: s.nextLevel,
      sp: s.spawnMs.toFixed(1),
      sc: s.score,
      ov: s.overMs.toFixed(1),
      rng: s.rngState,
      nid: s.nextId,
    }),
  );
}

export const kernelFruitMerge: GameKernel<StateFruitMerge, CommandFruitMerge, EventFruitMerge, ConfigFruitMerge> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(seed: number, config?: ConfigFruitMerge): StateFruitMerge {
    const cfg = normalizeConfigFruitMerge(config);
    const rng = new Rng(seed);
    const first = pickSpawnLevel(rng);
    const next = pickSpawnLevel(rng);
    return {
      pace: cfg.pace,
      guide: cfg.guide,
      cooldownMs: cfg.cooldownMs,
      dangerMs: cfg.dangerMs,
      status: 'playing',
      fruits: [],
      current: { level: first, x: (WALL_L + WALL_R) / 2 },
      nextLevel: next,
      spawnMs: 0,
      score: 0,
      merges: 0,
      bestLevel: 0,
      overMs: 0,
      elapsedMs: 0,
      nextId: 1,
      rngState: rng.state,
    };
  },

  dispatch(state: StateFruitMerge, command: CommandFruitMerge): StepResult<StateFruitMerge, EventFruitMerge> {
    if (state.status !== 'playing') {
      return { state, events: [{ type: 'invalid', reason: 'finished' }] };
    }
    if (command.type === 'move') {
      const x = command.x;
      if (typeof x !== 'number' || !Number.isFinite(x)) {
        return { state, events: [{ type: 'invalid', reason: 'range' }] };
      }
      const clamped = clampDropX(x, state.current.level);
      const next: StateFruitMerge = { ...state, current: { ...state.current, x: clamped } };
      return { state: next, events: [{ type: 'move', x: clamped }] };
    }
    if (command.type === 'drop') {
      if (state.spawnMs > 0) {
        return { state, events: [{ type: 'invalid', reason: 'cooldown' }] };
      }
      const cur = state.current;
      const r = fruitRadius(cur.level);
      const dropped: FruitMergeFruit = {
        id: state.nextId,
        level: cur.level,
        x: clampDropX(cur.x, cur.level),
        y: DROP_Y,
        vx: 0,
        vy: 30,
        r,
      };
      const rng = new Rng(state.rngState);
      const nextLevel = state.nextLevel;
      const following = pickSpawnLevel(rng);
      const nextCurrentLevel = nextLevel;
      const nextX = clampDropX(cur.x, nextCurrentLevel);
      const next: StateFruitMerge = {
        ...state,
        fruits: [...state.fruits, dropped],
        current: { level: nextCurrentLevel, x: nextX },
        nextLevel: following,
        spawnMs: state.cooldownMs,
        nextId: state.nextId + 1,
        rngState: rng.state,
      };
      return {
        state: next,
        events: [
          { type: 'drop', level: cur.level, x: dropped.x },
          { type: 'spawn', level: nextCurrentLevel, nextLevel: following },
        ],
      };
    }
    return { state, events: [{ type: 'invalid', reason: 'range' }] };
  },

  tick(state: StateFruitMerge, dtMs: number): StepResult<StateFruitMerge, EventFruitMerge> {
    if (state.status !== 'playing') return { state, events: [] };
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    const dt = Math.min(dtMs, 50);
    const events: EventFruitMerge[] = [];
    let fruits: FruitMergeFruit[] = state.fruits.map((f) => ({ ...f }));
    let nextId = state.nextId;
    let score = state.score;
    let merges = state.merges;
    let bestLevel = state.bestLevel;

    const spawnMs = Math.max(0, state.spawnMs - dt);
    const elapsedMs = state.elapsedMs + dt;
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP_MS));
    const h = dt / 1000 / steps;

    for (let s = 0; s < steps; s++) {
      // Integrate.
      for (const f of fruits) {
        f.vy += GRAVITY * h;
        clampSpeed(f);
        f.x += f.vx * h;
        f.y += f.vy * h;
      }
      // Walls and floor.
      for (const f of fruits) {
        if (f.x - f.r < WALL_L) {
          f.x = WALL_L + f.r;
          if (f.vx < 0) f.vx = -f.vx * REST_WALL;
        } else if (f.x + f.r > WALL_R) {
          f.x = WALL_R - f.r;
          if (f.vx > 0) f.vx = -f.vx * REST_WALL;
        }
        if (f.y + f.r > FLOOR_Y) {
          f.y = FLOOR_Y - f.r;
          if (f.vy > 0) f.vy = -f.vy * REST_FLOOR;
          f.vx *= GROUND_FRICTION;
          if (f.vy > -12 && f.vy < 0) f.vy = 0;
        }
      }
      // Merges.
      const m = mergePasses(fruits, nextId, score, merges, bestLevel, events);
      fruits = m.fruits;
      nextId = m.nextId;
      score = m.score;
      merges = m.merges;
      bestLevel = m.bestLevel;
      // Approximate damping & collision response (convincing weight, low jitter).
      for (const f of fruits) {
        f.vx *= 1 - 0.4 * h;
        f.vy *= 1 - 0.15 * h;
      }
      resolveCollisions(fruits);
    }

    let anyOver = false;
    for (const f of fruits) {
      if (f.y - f.r < DEATH_Y) {
        anyOver = true;
        break;
      }
    }
    const overMs = anyOver ? state.overMs + dt : 0;
    let status: FruitMergeStatus = state.status;
    if (overMs >= state.dangerMs) {
      status = 'lost';
      events.push({ type: 'lose', score });
    }
    const next: StateFruitMerge = {
      ...state,
      status,
      fruits,
      nextId,
      score,
      merges,
      bestLevel,
      spawnMs,
      elapsedMs,
      overMs: status === 'lost' ? Math.min(overMs, state.dangerMs) : overMs,
    };
    return { state: next, events };
  },

  isTerminal(state: StateFruitMerge): boolean {
    return state.status !== 'playing';
  },

  score(state: StateFruitMerge): number {
    return state.score;
  },

  checksum(state: StateFruitMerge): string {
    return checksumOf(state);
  },
};