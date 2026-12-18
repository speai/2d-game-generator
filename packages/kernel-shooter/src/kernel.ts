import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandShooter,
  ConfigShooter,
  Enemy,
  EnemyBullet,
  EnemyKind,
  EventShooter,
  Pickup,
  PickupKind,
  PlayerBullet,
  ShooterDensity,
  ShooterDifficulty,
  StateShooter,
} from './types';

export const KERNEL_ID = 'shooter';
export const KERNEL_VERSION = '1.0.0';
export const WORLD_W = 360;
export const WORLD_H = 640;
export const PLAYER_Y = 566;
export const PLAYER_R = 7;
export const PLAYER_SPEED = 620;
export const PLAYER_MIN_X = 16;
export const PLAYER_MAX_X = WORLD_W - 16;
export const PLAYER_MIN_Y = 140;
export const PLAYER_MAX_Y = WORLD_H - 30;
export const LIVES = 3;
export const MAX_WEAPON = 3;
export const FIRE_INTERVAL_MS = 200;
export const BULLET_SPEED = 540;
export const BULLET_R = 3;
export const ENEMY_BULLET_R = 4.5;
export const INVULN_MS = 1800;
export const DROP_CHANCE = 0.15;
export const DROP_SPEED = 110;
export const DROP_R = 11;
export const FIRST_SPAWN_MS = 480;
export const BASE_SPAWN_MS = 760;
export const GUNSHIP_FIRE_MS = 1500;
const SUBSTEP_MS = 10;

export const SHOOTER_DIFFICULTIES: readonly ShooterDifficulty[] = ['easy', 'normal', 'hard'];
export const SHOOTER_DENSITIES: readonly ShooterDensity[] = ['sparse', 'normal', 'dense'];

export const DIFFICULTY_TUNING: Readonly<
  Record<ShooterDifficulty, { speedMul: number; intervalMul: number; fireMul: number; bulletSpeed: number }>
> = {
  easy: { speedMul: 0.82, intervalMul: 1.25, fireMul: 1.15, bulletSpeed: 130 },
  normal: { speedMul: 1, intervalMul: 1, fireMul: 1, bulletSpeed: 155 },
  hard: { speedMul: 1.22, intervalMul: 0.78, fireMul: 0.85, bulletSpeed: 185 },
};

export const DENSITY_INTERVAL_MUL: Readonly<Record<ShooterDensity, number>> = {
  sparse: 1.35,
  normal: 1,
  dense: 0.72,
};

export interface NormalizedShooterConfig {
  readonly difficulty: ShooterDifficulty;
  readonly density: ShooterDensity;
  readonly powerups: boolean;
}

export function normalizeConfigShooter(config: ConfigShooter = {}): NormalizedShooterConfig {
  const difficulty: ShooterDifficulty =
    config.difficulty && (SHOOTER_DIFFICULTIES as readonly string[]).includes(config.difficulty) ? config.difficulty : 'normal';
  const density: ShooterDensity =
    config.density && (SHOOTER_DENSITIES as readonly string[]).includes(config.density) ? config.density : 'normal';
  return { difficulty, density, powerups: config.powerups !== false };
}

export const ENEMY_STATS: Readonly<Record<EnemyKind, { r: number; hp: number; score: number; vy: number; vx: number }>> = {
  scout: { r: 13, hp: 1, score: 10, vy: 125, vx: 0 },
  zig: { r: 14, hp: 2, score: 20, vy: 100, vx: 82 },
  gunship: { r: 20, hp: 5, score: 50, vy: 55, vx: 0 },
};

/** Current spawning cadence (ms between enemies) for a state. */
export function spawnIntervalMs(state: Pick<StateShooter, 'intervalMul' | 'elapsedMs'>): number {
  const ramp = Math.max(0.55, 1 - (state.elapsedMs / 120000) * 0.45);
  return BASE_SPAWN_MS * state.intervalMul * ramp;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function invalid(state: StateShooter): StepResult<StateShooter, EventShooter> {
  return { state, events: [{ type: 'invalid', reason: 'finished' }] };
}

export function createShooterState(seed: number, config: ConfigShooter = {}): StateShooter {
  const cfg = normalizeConfigShooter(config);
  const tune = DIFFICULTY_TUNING[cfg.difficulty];
  const rng = new Rng(seed >>> 0);
  const px = WORLD_W / 2;
  return {
    difficulty: cfg.difficulty,
    density: cfg.density,
    powerups: cfg.powerups,
    status: 'playing',
    player: { x: px, y: PLAYER_Y, tx: px, ty: PLAYER_Y, r: PLAYER_R },
    lives: LIVES,
    score: 0,
    kills: 0,
    weaponLevel: 1,
    shield: false,
    invulnMs: 0,
    fireInMs: 90,
    spawnInMs: FIRST_SPAWN_MS,
    elapsedMs: 0,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    drops: [],
    nextId: 1,
    rngState: rng.state,
    speedMul: tune.speedMul,
    intervalMul: tune.intervalMul * DENSITY_INTERVAL_MUL[cfg.density],
    fireMul: tune.fireMul,
    bulletSpeed: tune.bulletSpeed,
  };
}

function spawnEnemy(state: StateShooter, rng: Rng, events: EventShooter[]): StateShooter {
  const roll = rng.next();
  let kind: EnemyKind = 'scout';
  if (state.elapsedMs >= 16000 && roll < 0.18) kind = 'gunship';
  else if (state.elapsedMs >= 6000 && roll < 0.56) kind = 'zig';
  const st = ENEMY_STATS[kind];
  const x = 34 + rng.next() * (WORLD_W - 68);
  const dir = rng.next() < 0.5 ? -1 : 1;
  const enemy: Enemy = {
    id: state.nextId,
    kind,
    x,
    y: -st.r - 6,
    vx: kind === 'zig' ? st.vx * state.speedMul * dir : 0,
    vy: st.vy * state.speedMul,
    r: st.r,
    hp: st.hp,
    hpMax: st.hp,
    score: st.score,
    fireInMs: kind === 'gunship' ? GUNSHIP_FIRE_MS * state.fireMul : 0,
  };
  events.push({ type: 'spawn', kind });
  return { ...state, enemies: [...state.enemies, enemy], nextId: state.nextId + 1 };
}

function firePlayer(state: StateShooter, events: EventShooter[]): StateShooter {
  const p = state.player;
  const shots: { dx: number; vx: number }[] =
    state.weaponLevel <= 1
      ? [{ dx: 0, vx: 0 }]
      : state.weaponLevel === 2
        ? [
            { dx: -8, vx: 0 },
            { dx: 8, vx: 0 },
          ]
        : [
            { dx: -12, vx: -46 },
            { dx: 0, vx: 0 },
            { dx: 12, vx: 46 },
          ];
  let nextId = state.nextId;
  const bullets: PlayerBullet[] = shots.map((s) => ({
    id: nextId++,
    x: clamp(p.x + s.dx, 6, WORLD_W - 6),
    y: p.y - 16,
    vx: s.vx,
    vy: -BULLET_SPEED,
    r: BULLET_R,
  }));
  events.push({ type: 'shoot' });
  return { ...state, bullets: [...state.bullets, ...bullets], nextId, fireInMs: FIRE_INTERVAL_MS };
}

interface StepAcc {
  state: StateShooter;
  events: EventShooter[];
  rng: Rng;
}

/** Apply one hit to the player, respecting shield / invulnerability. */
function hurtPlayer(state: StateShooter, events: EventShooter[]): StateShooter {
  if (state.invulnMs > 0) return state;
  if (state.shield) {
    events.push({ type: 'shieldBreak' });
    return { ...state, shield: false };
  }
  const lives = state.lives - 1;
  events.push({ type: 'hitPlayer', lives });
  if (lives <= 0) {
    events.push({ type: 'over', score: state.score });
    return { ...state, lives: 0, status: 'lost' };
  }
  return { ...state, lives, invulnMs: INVULN_MS };
}

function stepOnce(acc: StepAcc, dtMs: number): void {
  const dt = dtMs / 1000;
  const events = acc.events;
  let state = { ...acc.state, elapsedMs: acc.state.elapsedMs + dtMs };

  // --- player chase ---
  {
    const p = state.player;
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);
    const maxStep = (PLAYER_SPEED * dtMs) / 1000;
    if (dist > 1e-6) {
      if (dist <= maxStep) {
        state = { ...state, player: { ...p, x: p.tx, y: p.ty } };
      } else {
        state = { ...state, player: { ...p, x: p.x + (dx / dist) * maxStep, y: p.y + (dy / dist) * maxStep } };
      }
    }
  }
  if (state.invulnMs > 0) {
    state = { ...state, invulnMs: Math.max(0, state.invulnMs - dtMs) };
  }

  // --- auto fire ---
  if (state.fireInMs > 0) state = { ...state, fireInMs: state.fireInMs - dtMs };
  if (state.fireInMs <= 0) {
    state = firePlayer(state, events);
  }

  // --- spawning ---
  if (state.spawnInMs > 0) state = { ...state, spawnInMs: state.spawnInMs - dtMs };
  if (state.spawnInMs <= 0) {
    state = spawnEnemy(state, acc.rng, events);
    state = { ...state, spawnInMs: spawnIntervalMs(state) };
  }

  // --- move enemies & enemy fire ---
  {
    const enemies: Enemy[] = [];
    const enemyBullets: EnemyBullet[] = [...state.enemyBullets];
    let nextId = state.nextId;
    for (const e of state.enemies) {
      let { x, y, vx, fireInMs } = e;
      x += vx * dt;
      y += e.vy * dt;
      if (e.kind === 'zig') {
        if (x < e.r + 6 && vx < 0) {
          x = e.r + 6;
          vx = Math.abs(vx);
        } else if (x > WORLD_W - e.r - 6 && vx > 0) {
          x = WORLD_W - e.r - 6;
          vx = -Math.abs(vx);
        }
      }
      if (e.kind === 'gunship') {
        fireInMs -= dtMs;
        if (fireInMs <= 0) {
          const p = state.player;
          const ang = Math.atan2(p.y - y, p.x - x);
          enemyBullets.push({
            id: nextId++,
            x,
            y: y + e.r * 0.4,
            vx: Math.cos(ang) * state.bulletSpeed,
            vy: Math.sin(ang) * state.bulletSpeed,
            r: ENEMY_BULLET_R,
          });
          events.push({ type: 'enemyShoot' });
          fireInMs = GUNSHIP_FIRE_MS * state.fireMul;
        }
      }
      if (y - e.r > WORLD_H) {
        events.push({ type: 'escape', kind: e.kind });
        continue;
      }
      enemies.push({ ...e, x, y, vx, fireInMs });
    }
    state = { ...state, enemies, enemyBullets, nextId };
  }

  // --- move bullets ---
  {
    const bullets: PlayerBullet[] = [];
    for (const b of state.bullets) {
      const nb = { ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt };
      if (nb.y > -12 && nb.x > -12 && nb.x < WORLD_W + 12) bullets.push(nb);
    }
    const enemyBullets: EnemyBullet[] = [];
    for (const b of state.enemyBullets) {
      const nb = { ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt };
      if (nb.y > -12 && nb.y < WORLD_H + 12 && nb.x > -12 && nb.x < WORLD_W + 12) enemyBullets.push(nb);
    }
    state = { ...state, bullets, enemyBullets };
  }

  // --- player bullets vs enemies ---
  if (state.bullets.length > 0 && state.enemies.length > 0) {
    let bullets: PlayerBullet[] = [...state.bullets];
    let enemies: Enemy[] = [...state.enemies];
    const drops: Pickup[] = [...state.drops];
    let nextId = state.nextId;
    let score = state.score;
    let kills = state.kills;
    let weaponLevel = state.weaponLevel;
    let shield = state.shield;
    for (const b of state.bullets) {
      if (b.y > WORLD_H) continue;
      let hitIdx = -1;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i] as Enemy;
        const rr = e.r + b.r;
        if ((e.x - b.x) * (e.x - b.x) + (e.y - b.y) * (e.y - b.y) <= rr * rr) {
          hitIdx = i;
          break;
        }
      }
      if (hitIdx < 0) continue;
      bullets = bullets.filter((it) => it.id !== b.id);
      const e = enemies[hitIdx] as Enemy;
      const hp = e.hp - 1;
      const destroyed = hp <= 0;
      const gained = destroyed ? e.score : 0;
      if (destroyed) {
        enemies = enemies.filter((it) => it.id !== e.id);
        score += e.score;
        kills += 1;
        events.push({ type: 'hit', kind: e.kind, destroyed: true, gained, score, x: e.x, y: e.y });
        if (state.powerups && drops.length < 3 && acc.rng.next() < DROP_CHANCE) {
          const kind: PickupKind = weaponLevel < MAX_WEAPON && acc.rng.next() < 0.62 ? 'power' : 'shield';
          drops.push({ id: nextId++, kind, x: e.x, y: e.y, vy: DROP_SPEED, r: DROP_R });
        }
      } else {
        enemies = enemies.map((it) => (it.id === e.id ? { ...it, hp } : it));
        events.push({ type: 'hit', kind: e.kind, destroyed: false, gained: 0, score, x: e.x, y: e.y });
      }
    }
    state = { ...state, bullets, enemies, drops, nextId, score, kills, weaponLevel, shield };
  }

  // --- enemies vs player (ram) ---
  if (state.enemies.length > 0 && state.status === 'playing') {
    const kept: Enemy[] = [];
    let rammed = false;
    for (const e of state.enemies) {
      const p = state.player;
      const rr = e.r + p.r - 3;
      const hit = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) <= rr * rr;
      if (hit) {
        rammed = true;
        continue; // enemy is destroyed by the collision
      }
      kept.push(e);
    }
    if (rammed) {
      state = hurtPlayer({ ...state, enemies: kept }, events);
      if (state.status !== 'playing') {
        acc.state = state;
        return;
      }
    }
  }

  // --- enemy bullets vs player ---
  if (state.enemyBullets.length > 0 && state.status === 'playing') {
    const p = state.player;
    const kept: EnemyBullet[] = [];
    let anyHit = false;
    for (const b of state.enemyBullets) {
      const rr = b.r + p.r;
      if (!anyHit && (b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) <= rr * rr) {
        anyHit = true;
        continue;
      }
      kept.push(b);
    }
    if (anyHit) {
      state = hurtPlayer({ ...state, enemyBullets: kept }, events);
      if (state.status !== 'playing') {
        acc.state = state;
        return;
      }
    }
  }

  if (state.status !== 'playing') {
    acc.state = state;
    return;
  }

  // --- drops fall, pickup, expire ---
  if (state.drops.length > 0) {
    const p = state.player;
    const kept: Pickup[] = [];
    let weaponLevel = state.weaponLevel;
    let shield = state.shield;
    let score = state.score;
    for (const d of state.drops) {
      const moved = { ...d, y: d.y + d.vy * dt };
      const rr = d.r + p.r + 6;
      if ((moved.x - p.x) * (moved.x - p.x) + (moved.y - p.y) * (moved.y - p.y) <= rr * rr) {
        if (d.kind === 'power') {
          weaponLevel = Math.min(MAX_WEAPON, weaponLevel + 1);
        } else {
          shield = true;
        }
        events.push({ type: 'pickup', kind: d.kind, weaponLevel, shield });
        continue;
      }
      if (moved.y - moved.r > WORLD_H) continue;
      kept.push(moved);
    }
    state = { ...state, drops: kept, weaponLevel, shield, score };
  }

  acc.state = state;
}

export const kernelShooter: GameKernel<StateShooter, CommandShooter, EventShooter, ConfigShooter> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(seed: number, config?: ConfigShooter): StateShooter {
    return createShooterState(seed, config);
  },

  dispatch(state: StateShooter, cmd: CommandShooter): StepResult<StateShooter, EventShooter> {
    if (state.status === 'lost') return invalid(state);
    if (cmd.type === 'moveTo') {
      if (typeof cmd.x !== 'number' || typeof cmd.y !== 'number' || !Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) {
        return { state, events: [{ type: 'invalid', reason: 'range' }] };
      }
      const tx = clamp(cmd.x, PLAYER_MIN_X, PLAYER_MAX_X);
      const ty = clamp(cmd.y, PLAYER_MIN_Y, PLAYER_MAX_Y);
      return { state: { ...state, player: { ...state.player, tx, ty } }, events: [] };
    }
    return { state, events: [{ type: 'invalid', reason: 'range' }] };
  },

  tick(state: StateShooter, dtMs: number): StepResult<StateShooter, EventShooter> {
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    if (state.status !== 'playing') return { state, events: [] };
    const acc: StepAcc = { state, events: [], rng: new Rng(state.rngState) };
    let remaining = Math.min(dtMs, 50);
    while (remaining > 1e-6 && acc.state.status === 'playing') {
      const step = Math.min(SUBSTEP_MS, remaining);
      remaining -= step;
      stepOnce(acc, step);
    }
    acc.state = { ...acc.state, rngState: acc.rng.state };
    return { state: acc.state, events: acc.events };
  },

  isTerminal(state: StateShooter): boolean {
    return state.status === 'lost';
  },

  score(state: StateShooter): number {
    return state.score;
  },

  checksum(state: StateShooter): string {
    const f = (n: number): string => n.toFixed(2);
    const sig = [
      'sht',
      state.difficulty,
      state.density,
      state.powerups ? 1 : 0,
      state.status,
      state.lives,
      state.score,
      state.kills,
      state.weaponLevel,
      state.shield ? 1 : 0,
      state.invulnMs.toFixed(0),
      state.fireInMs.toFixed(0),
      state.spawnInMs.toFixed(0),
      f(state.player.x),
      f(state.player.y),
      state.bullets.map((b) => `${b.id}:${f(b.x)}:${f(b.y)}`).join(';'),
      state.enemyBullets.map((b) => `${b.id}:${f(b.x)}:${f(b.y)}`).join(';'),
      state.enemies.map((e) => `${e.id}:${e.kind}:${f(e.x)}:${f(e.y)}:${e.hp}`).join(';'),
      state.drops.map((d) => `${d.id}:${d.kind}:${f(d.x)}:${f(d.y)}`).join(';'),
      state.nextId,
      state.rngState,
    ].join('|');
    return fnv1a(sig);
  },
};