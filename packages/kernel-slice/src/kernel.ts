import { createProjectile, segmentCircleHit, stepProjectile } from '@games/physics';
import { clamp } from '@games/kit';
import type {
  ActionSlice,
  ConfigSlice,
  EventSlice,
  ResolvedConfigSlice,
  ResultSlice,
  SliceBombs,
  SliceFruit,
  SliceFruitKind,
  SliceSpeed,
  StateSlice,
} from './types';

export const WORLD_W = 360;
export const WORLD_H = 640;
export const GRAVITY = 1500;
export const DURATION_MS = 60000;
export const COMBO_WINDOW_MS = 620;
export const MISS_LIMIT = 3;

const SPEEDS: readonly SliceSpeed[] = ['slow', 'normal', 'fast'];
const BOMB_OPTIONS: readonly SliceBombs[] = ['few', 'normal', 'many'];
const FRUIT_KINDS: readonly Exclude<SliceFruitKind, 'bomb'>[] = ['watermelon', 'orange', 'apple', 'lemon', 'kiwi'];

const SPAWN_INTERVAL: Record<SliceSpeed, number> = { slow: 980, normal: 780, fast: 600 };
const BOMB_CHANCE: Record<SliceBombs, number> = { few: 0.05, normal: 0.12, many: 0.22 };

export function normalizeConfigSlice(config?: ConfigSlice): ResolvedConfigSlice {
  const speed: SliceSpeed = config?.speed && SPEEDS.includes(config.speed) ? config.speed : 'normal';
  const bombs: SliceBombs = config?.bombs && BOMB_OPTIONS.includes(config.bombs) ? config.bombs : 'normal';
  return { speed, bombs };
}

function rngNext(state: number): { value: number; state: number } {
  let t = (state + 0x6d2b79f5) | 0;
  let value = Math.imul(t ^ (t >>> 15), 1 | t);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  const out = ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  return { value: out, state: t };
}

export function createInitialState(seed: number, config?: ConfigSlice): StateSlice {
  const { speed, bombs } = normalizeConfigSlice(config);
  return {
    speed,
    bombs,
    status: 'playing',
    overReason: null,
    timeLeftMs: DURATION_MS,
    durationMs: DURATION_MS,
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: MISS_LIMIT,
    sliced: 0,
    missed: 0,
    fruits: [],
    spawnTimerMs: 0,
    elapsedMs: 0,
    lastSliceAtMs: -99999,
    nextId: 1,
    rngState: seed | 0,
    seed,
  };
}

function spawnFruit(s: StateSlice, events: EventSlice[]): void {
  const r1 = rngNext(s.rngState);
  s.rngState = r1.state;
  const r2 = rngNext(s.rngState);
  s.rngState = r2.state;
  const r3 = rngNext(s.rngState);
  s.rngState = r3.state;

  const elapsedRatio = 1 - s.timeLeftMs / s.durationMs;
  const bombChance = s.elapsedMs > 2200 ? BOMB_CHANCE[s.bombs] * (0.7 + elapsedRatio * 0.6) : 0;
  const isBomb = r1.value < bombChance;
  const kind: SliceFruitKind = isBomb
    ? 'bomb'
    : (FRUIT_KINDS[Math.floor(r2.value * FRUIT_KINDS.length)] as Exclude<SliceFruitKind, 'bomb'>);

  const x = 52 + r3.value * (WORLD_W - 104);
  const r4 = rngNext(s.rngState);
  s.rngState = r4.state;
  const r5 = rngNext(s.rngState);
  s.rngState = r5.state;
  const vx = (r4.value - 0.5) * 180;
  const height = 380 + r5.value * 180;
  const vy = -Math.sqrt(2 * GRAVITY * height);
  const id = s.nextId++;
  const fruit: SliceFruit = {
    id,
    kind,
    projectile: createProjectile({ x, y: WORLD_H + 26, vx, vy, r: kind === 'bomb' ? 21 : kind === 'watermelon' ? 26 : 20, gravity: GRAVITY }),
    alive: true,
  };
  s.fruits.push(fruit);
  events.push({ type: 'spawn', id, kind });
}

function finish(s: StateSlice, reason: 'time' | 'lives' | 'bomb', events: EventSlice[]): StateSlice {
  if (s.status !== 'playing') return s;
  const next: StateSlice = { ...s, status: 'over', overReason: reason, combo: 0 };
  events.push({ type: 'over', reason, score: next.score, maxCombo: next.maxCombo });
  return next;
}

export function dispatch(state: StateSlice, action: ActionSlice): ResultSlice {
  const events: EventSlice[] = [];
  if (action.type === 'reset') {
    return { state: createInitialState(state.seed, { speed: state.speed, bombs: state.bombs }), events };
  }

  if (action.type === 'slice') {
    if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
    const dx = action.x2 - action.x1;
    const dy = action.y2 - action.y1;
    if (Math.hypot(dx, dy) < 6) return { state, events: [{ type: 'invalid' }] };

    const fruits = state.fruits.map((f) => ({ ...f, projectile: { ...f.projectile } }));
    const hitFruits: SliceFruit[] = [];
    let bomb: SliceFruit | null = null;
    for (const f of fruits) {
      if (!f.alive) continue;
      const hit = segmentCircleHit(action.x1, action.y1, action.x2, action.y2, { x: f.projectile.x, y: f.projectile.y, r: f.projectile.r });
      if (!hit.hit) continue;
      if (f.kind === 'bomb') {
        bomb = f;
        f.alive = false;
        break;
      }
      f.alive = false;
      hitFruits.push(f);
    }

    if (bomb) {
      const x = bomb.projectile.x;
      const y = bomb.projectile.y;
      events.push({ type: 'bomb', x, y });
      let next: StateSlice = { ...state, fruits, combo: 0 };
      next = finish(next, 'bomb', events);
      return { state: next, events };
    }
    if (hitFruits.length === 0) return { state, events };

    const now = state.elapsedMs;
    let combo = now - state.lastSliceAtMs <= COMBO_WINDOW_MS ? state.combo : 0;
    let score = state.score;
    let gainedTotal = 0;
    for (const f of hitFruits) {
      combo += 1;
      const bonus = Math.min(combo, 10);
      const points = 10 * bonus;
      score += points;
      gainedTotal += points;
      events.push({ type: 'slice', id: f.id, kind: f.kind, x: f.projectile.x, y: f.projectile.y, score: points, combo });
    }
    if (hitFruits.length >= 2) events.push({ type: 'multi', count: hitFruits.length, score: gainedTotal });
    const remaining = fruits.filter((f) => f.alive);
    return {
      state: {
        ...state,
        fruits: remaining,
        score,
        combo,
        maxCombo: Math.max(state.maxCombo, combo),
        sliced: state.sliced + hitFruits.length,
        lastSliceAtMs: now,
      },
      events,
    };
  }

  // tick
  if (state.status !== 'playing') return { state, events };
  const dtMs = clamp(action.dtMs, 0, 50);
  const dtSec = dtMs / 1000;
  const next: StateSlice = {
    ...state,
    fruits: state.fruits.map((f) => ({ ...f, projectile: { ...f.projectile } })),
  };
  next.elapsedMs += dtMs;
  next.timeLeftMs = Math.max(0, state.timeLeftMs - dtMs);

  const survivors: SliceFruit[] = [];
  const missedNow: SliceFruit[] = [];
  for (const f of next.fruits) {
    if (!f.alive) continue;
    stepProjectile(f.projectile, dtSec);
    const p = f.projectile;
    if (p.x - p.r < 0 && p.vx < 0) {
      p.x = p.r;
      p.vx = -p.vx * 0.6;
    } else if (p.x + p.r > WORLD_W && p.vx > 0) {
      p.x = WORLD_W - p.r;
      p.vx = -p.vx * 0.6;
    }
    if (p.y - p.r > WORLD_H + 24) {
      if (f.kind !== 'bomb') missedNow.push(f);
      continue;
    }
    survivors.push(f);
  }
  next.fruits = survivors;
  if (missedNow.length > 0) {
    for (const f of missedNow) {
      next.lives = Math.max(0, next.lives - 1);
      next.missed += 1;
      events.push({ type: 'miss', kind: f.kind, x: f.projectile.x, y: WORLD_H, lives: next.lives });
    }
    next.combo = 0;
  }

  if (next.lives <= 0) {
    return { state: finish(next, 'lives', events), events };
  }
  if (next.timeLeftMs <= 0) {
    return { state: finish(next, 'time', events), events };
  }

  const interval = Math.max(360, SPAWN_INTERVAL[next.speed] * (1 - 0.3 * (next.elapsedMs / DURATION_MS)));
  next.spawnTimerMs = state.spawnTimerMs + dtMs;
  while (next.spawnTimerMs >= interval) {
    next.spawnTimerMs -= interval;
    if (next.elapsedMs > 300) spawnFruit(next, events);
    // occasional double wave on faster modes
    if (next.speed !== 'slow' && events.length > 0 && nudgeDouble(next, interval)) spawnFruit(next, events);
  }
  return { state: next, events };
}

function nudgeDouble(s: StateSlice, _interval: number): boolean {
  const r = rngNext(s.rngState);
  s.rngState = r.state;
  const chance = s.speed === 'fast' ? 0.34 : 0.18;
  return r.value < chance && s.fruits.length < 7;
}