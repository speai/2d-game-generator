import { createRng } from '@games/drill';

export type GrowDuration = '60' | '90';
export type GrowDifficulty = 'easy' | 'normal' | 'hard';

export const GROW_DURATION_LABEL: Record<GrowDuration, string> = {
  '60': '60 秒',
  '90': '90 秒',
};

export const GROW_DIFFICULTY_LABEL: Record<GrowDifficulty, string> = {
  easy: '轻松',
  normal: '标准',
  hard: '硬核',
};

/** Logical square arena: every coordinate lives in [0, GROW_ARENA]. */
export const GROW_ARENA = 100;

/** Radius of the player fish at the start, after each meal, and at full growth. */
export const GROW_PLAYER_START_R = 4.2;
export const GROW_PLAYER_GROW = 0.32;
export const GROW_PLAYER_MAX_R = 11.5;

/** Seven fish tiers, from tiny fry to a deep-sea giant. */
export const GROW_TIER_RADIUS = [2.1, 2.8, 3.6, 4.6, 5.9, 7.5, 9.6] as const;
export const GROW_TIER_POINTS = [6, 10, 15, 22, 32, 46, 68] as const;

/** Eat again within this window to raise the combo multiplier (up to x3). */
export const GROW_COMBO_WINDOW_MS = 2000;
/** Grace period after bumping into a bigger fish. */
export const GROW_INVULN_MS = 1200;

export const GROW_DEFAULT_SEED = 20261222;

export interface GrowDifficultySpec {
  /** Fish kept alive in the arena. */
  fish: number;
  /** Global fish speed multiplier. */
  speed: number;
  /** Hearts before the round ends. */
  lives: number;
  /** Smaller fish swim away from the player. */
  flee: boolean;
  /** Bigger fish steer toward the player. */
  chase: boolean;
}

export const GROW_DIFF_SPEC: Record<GrowDifficulty, GrowDifficultySpec> = {
  easy: { fish: 12, speed: 0.82, lives: 3, flee: false, chase: false },
  normal: { fish: 15, speed: 1.0, lives: 3, flee: true, chase: false },
  hard: { fish: 18, speed: 1.16, lives: 2, flee: true, chase: true },
};

/** Player swim speed in logical units per second, by difficulty. */
export const GROW_PLAYER_SPEED: Record<GrowDifficulty, number> = {
  easy: 44,
  normal: 46,
  hard: 48,
};

export interface GrowConfig {
  duration: GrowDuration;
  difficulty: GrowDifficulty;
}

export function normalizeConfigArcadeGrow(raw: unknown): GrowConfig {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const duration: GrowDuration = g.duration === '90' ? '90' : '60';
  const difficulty: GrowDifficulty =
    g.difficulty === 'easy' || g.difficulty === 'hard' ? g.difficulty : 'normal';
  return { duration, difficulty };
}

export type GrowRelation = 'prey' | 'neutral' | 'predator';

/** Can the player eat this fish, ignore it, or does it bite? */
export function growRelation(fishR: number, playerR: number): GrowRelation {
  if (fishR < playerR * 0.94) return 'prey';
  if (fishR > playerR * 1.06) return 'predator';
  return 'neutral';
}

export function growPlayerRadius(eaten: number): number {
  return Math.min(GROW_PLAYER_MAX_R, GROW_PLAYER_START_R + Math.max(0, eaten) * GROW_PLAYER_GROW);
}

/** Meals needed to reach size levels 1..6. */
export const GROW_LEVEL_EATEN = [0, 1, 3, 6, 10, 15] as const;

export function growSizeLevel(eaten: number): number {
  let level = 1;
  for (let i = 0; i < GROW_LEVEL_EATEN.length; i += 1) {
    if (eaten >= (GROW_LEVEL_EATEN[i] as number)) level = i + 1;
  }
  return level;
}

/** x1 at combo 1, +0.25 per extra meal, capped at x3. */
export function growComboMultiplier(combo: number): number {
  return 1 + 0.25 * Math.min(Math.max(0, combo - 1), 8);
}

/** Base cruising speed (logical units / s) for a tier: small fish are quick, giants are slow. */
export function growBaseSpeed(tier: number): number {
  const t = Math.max(0, Math.min(GROW_TIER_RADIUS.length - 1, Math.floor(tier)));
  return 13 - t * 1.1;
}

export interface GrowFish {
  id: number;
  tier: number;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  /** Deterministic animation phase for the tail wiggle. */
  phase: number;
}

export type GrowEvent = '' | 'eat' | 'hit' | 'over' | 'reset';

export type GrowEndedReason = '' | 'time' | 'hit';

export interface StateArcadeGrow {
  duration: GrowDuration;
  difficulty: GrowDifficulty;
  seed: number;
  rngState: number;
  status: 'playing' | 'over';
  endedReason: GrowEndedReason;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  score: number;
  combo: number;
  bestCombo: number;
  comboMs: number;
  eaten: number;
  hits: number;
  lives: number;
  invulnMs: number;
  player: { x: number; y: number; targetX: number; targetY: number; r: number; dir: 1 | -1 };
  fish: GrowFish[];
  nextId: number;
  lastEvent: GrowEvent;
  lastPoints: number;
  lastTier: number;
  lastCombo: number;
  lastReason: '' | 'time' | 'hit';
}

export type ActionArcadeGrow =
  | { type: 'move'; x: number; y: number }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultArcadeGrow {
  state: StateArcadeGrow;
  events: string[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function stepSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
}

interface SpawnResult {
  fish: GrowFish;
  rngState: number;
  nextId: number;
}

function spawnFish(
  rngState: number,
  playerR: number,
  playerX: number,
  playerY: number,
  fish: GrowFish[],
  spec: GrowDifficultySpec,
  nextId: number,
): SpawnResult {
  const spec_ = spec;
  const pickRng = createRng(rngState);
  let predators = 0;
  for (const f of fish) {
    if (growRelation(f.r, playerR) === 'predator') predators += 1;
  }
  const maxPredators = Math.max(2, Math.ceil(spec_.fish * 0.4));
  const weights = GROW_TIER_RADIUS.map((r, i) => {
    const rel = growRelation(r, playerR);
    if (rel === 'prey') return Math.max(1.2, 5 - i * 0.4);
    if (rel === 'predator') return predators >= maxPredators ? 0 : r > playerR * 1.6 ? 0.7 : 1.8;
    return 0.9;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = pickRng() * total;
  let tier = 0;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i] as number;
    if (roll <= 0) {
      tier = i;
      break;
    }
  }
  const rs = stepSeed(rngState);
  const rng = createRng(rs);
  const r = GROW_TIER_RADIUS[tier] as number;
  const edge = Math.floor(rng() * 4);
  const along = rng();
  let x = 0;
  let y = 0;
  if (edge === 0) {
    x = r + 1 + along * (100 - 2 * r - 2);
    y = r + 1;
  } else if (edge === 1) {
    x = r + 1 + along * (100 - 2 * r - 2);
    y = 99 - r;
  } else if (edge === 2) {
    x = r + 1;
    y = r + 1 + along * (100 - 2 * r - 2);
  } else {
    x = 99 - r;
    y = r + 1 + along * (100 - 2 * r - 2);
  }
  // Do not drop a fish right on top of the player: mirror along the edge until it is far enough.
  if (Math.hypot(x - playerX, y - playerY) < 26) {
    if (edge === 0 || edge === 1) x = 100 - x;
    else y = 100 - y;
  }
  // Mirroring across the edge midpoint can move the spawn *closer* when the player hugs the edge near
  // the centre (e.g. eating a meal at (61,6) and a giant respawns at (59.9,8.5)): in that case use the
  // edge end farthest from the player, which is always ~40+ units away for every tier.
  if (Math.hypot(x - playerX, y - playerY) < 26) {
    if (edge === 0 || edge === 1) x = playerX <= 50 ? 100 - r - 0.5 : r + 0.5;
    else y = playerY <= 50 ? 100 - r - 0.5 : r + 0.5;
  }
  const dirX: 1 | -1 = rng() < 0.5 ? -1 : 1;
  const angle = dirX * (0.2 + rng() * 0.6);
  const speed = growBaseSpeed(tier) * spec_.speed;
  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed;
  if (edge === 2 && vx < 0) vx = -vx;
  if (edge === 3 && vx > 0) vx = -vx;
  if (edge === 0 && vy < 0) vy = -vy;
  if (edge === 1 && vy > 0) vy = -vy;
  const fishOut: GrowFish = {
    id: nextId,
    tier,
    r,
    x: clamp(x, r + 0.5, 100 - r - 0.5),
    y: clamp(y, r + 0.5, 100 - r - 0.5),
    vx,
    vy,
    dir: vx < 0 ? -1 : 1,
    phase: rng() * Math.PI * 2,
  };
  return { fish: fishOut, rngState: stepSeed(rs), nextId: nextId + 1 };
}

export function createStateArcadeGrow(raw?: unknown, seed: number = GROW_DEFAULT_SEED): StateArcadeGrow {
  const cfg = normalizeConfigArcadeGrow(raw);
  const spec = GROW_DIFF_SPEC[cfg.difficulty];
  const totalMs = (cfg.duration === '90' ? 90 : 60) * 1000;
  const seedOut = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : GROW_DEFAULT_SEED;
  const player = {
    x: GROW_ARENA / 2,
    y: GROW_ARENA / 2,
    targetX: GROW_ARENA / 2,
    targetY: GROW_ARENA / 2,
    r: GROW_PLAYER_START_R,
    dir: 1 as 1 | -1,
  };
  let rngState = stepSeed(seedOut);
  let nextId = 1;
  const fish: GrowFish[] = [];
  while (fish.length < spec.fish) {
    const spawned = spawnFish(rngState, player.r, player.x, player.y, fish, spec, nextId);
    fish.push(spawned.fish);
    rngState = spawned.rngState;
    nextId = spawned.nextId;
  }
  return {
    duration: cfg.duration,
    difficulty: cfg.difficulty,
    seed: seedOut,
    rngState,
    status: 'playing',
    endedReason: '',
    totalMs,
    remainingMs: totalMs,
    elapsedMs: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    comboMs: 0,
    eaten: 0,
    hits: 0,
    lives: spec.lives,
    invulnMs: 0,
    player,
    fish,
    nextId,
    lastEvent: '',
    lastPoints: 0,
    lastTier: -1,
    lastCombo: 0,
    lastReason: '',
  };
}

function moveAction(state: StateArcadeGrow, action: { x: number; y: number }): ResultArcadeGrow {
  if (state.status !== 'playing') return { state, events: [] };
  const nx = Number(action.x);
  const ny = Number(action.y);
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return { state, events: [] };
  const targetX = clamp(nx, 0, GROW_ARENA);
  const targetY = clamp(ny, 0, GROW_ARENA);
  if (targetX === state.player.targetX && targetY === state.player.targetY) return { state, events: [] };
  return { state: { ...state, player: { ...state.player, targetX, targetY } }, events: [] };
}

function tickAction(state: StateArcadeGrow, rawMs: number): ResultArcadeGrow {
  const ms = Math.max(0, Math.floor(Number(rawMs) || 0));
  if (!ms || state.status !== 'playing') return { state, events: [] };
  const spec = GROW_DIFF_SPEC[state.difficulty];
  const dt = ms / 1000;
  const events: string[] = [];

  const remainingMs = Math.max(0, state.remainingMs - ms);
  const elapsedMs = state.elapsedMs + ms;

  let comboMs = Math.max(0, state.comboMs - ms);
  let combo = comboMs > 0 ? state.combo : 0;
  let invulnMs = Math.max(0, state.invulnMs - ms);

  let { x: px, y: py, targetX, targetY, r: pr, dir } = state.player;
  const dx = targetX - px;
  const dy = targetY - py;
  const dist = Math.hypot(dx, dy);
  const move = GROW_PLAYER_SPEED[state.difficulty] * dt;
  if (dist > 0.0001) {
    if (dist <= move) {
      px = targetX;
      py = targetY;
    } else {
      px += (dx / dist) * move;
      py += (dy / dist) * move;
    }
    if (Math.abs(dx) > 0.6) dir = dx < 0 ? -1 : 1;
  }
  px = clamp(px, 0, GROW_ARENA);
  py = clamp(py, 0, GROW_ARENA);

  // ---- Fish movement ----
  const fish = state.fish.map((f) => ({ ...f }));
  for (const f of fish) {
    const topSpeed = growBaseSpeed(f.tier) * spec.speed;
    const vlen = Math.hypot(f.vx, f.vy) || 1;
    let vx = (f.vx / vlen) * topSpeed;
    let vy = (f.vy / vlen) * topSpeed;
    const rel = growRelation(f.r, pr);
    if (rel === 'prey' && spec.flee) {
      const fx = f.x - px;
      const fy = f.y - py;
      const fd = Math.hypot(fx, fy);
      if (fd < 16 && fd > 0.01) {
        const k = (16 - fd) / 16;
        vx += (fx / fd) * topSpeed * 1.5 * k;
        vy += (fy / fd) * topSpeed * 1.5 * k;
      }
    } else if (rel === 'predator' && spec.chase) {
      const tx = px - f.x;
      const ty = py - f.y;
      const td = Math.hypot(tx, ty);
      if (td < 26 && td > 0.01) {
        const k = 0.62 * (1 - td / 34);
        vx = vx * (1 - k) + (tx / td) * topSpeed * k;
        vy = vy * (1 - k) + (ty / td) * topSpeed * k;
      }
    }
    f.vx = vx;
    f.vy = vy;
    f.dir = vx < 0 ? -1 : 1;
    f.x += vx * dt;
    f.y += vy * dt;
    if (f.x < f.r) {
      f.x = f.r;
      f.vx = Math.abs(f.vx);
      f.dir = 1;
    } else if (f.x > GROW_ARENA - f.r) {
      f.x = GROW_ARENA - f.r;
      f.vx = -Math.abs(f.vx);
      f.dir = -1;
    }
    if (f.y < f.r) {
      f.y = f.r;
      f.vy = Math.abs(f.vy);
    } else if (f.y > GROW_ARENA - f.r) {
      f.y = GROW_ARENA - f.r;
      f.vy = -Math.abs(f.vy);
    }
  }

  // ---- Collisions ----
  let score = state.score;
  let eaten = state.eaten;
  let hits = state.hits;
  let lives = state.lives;
  let bestCombo = state.bestCombo;
  let lastEvent: GrowEvent = '';
  let lastPoints = 0;
  let lastTier = -1;
  let lastCombo = 0;
  let hitTier = -1;
  const count = fish.length;
  const replacements: number[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const f = fish[i] as GrowFish;
    const rel = growRelation(f.r, pr);
    if (rel === 'neutral') continue;
    const fd = Math.hypot(f.x - px, f.y - py);
    if (rel === 'prey') {
      if (fd < pr * 0.78 + f.r * 0.55) {
        combo = comboMs > 0 ? combo + 1 : 1;
        comboMs = GROW_COMBO_WINDOW_MS;
        bestCombo = Math.max(bestCombo, combo);
        const pts = Math.round((GROW_TIER_POINTS[f.tier] as number) * growComboMultiplier(combo));
        score += pts;
        eaten += 1;
        pr = growPlayerRadius(eaten);
        lastEvent = 'eat';
        lastPoints = pts;
        lastTier = f.tier;
        lastCombo = combo;
        events.push('eat');
        fish.splice(i, 1);
        replacements.push(f.tier);
      }
    } else if (rel === 'predator') {
      if (invulnMs <= 0 && fd < pr * 0.7 + f.r * 0.6) {
        hits += 1;
        lives = Math.max(0, lives - 1);
        invulnMs = GROW_INVULN_MS;
        combo = 0;
        comboMs = 0;
        hitTier = f.tier;
        events.push('hit');
      }
    }
  }

  // 同一帧既吃到小鱼又被大鱼咬到：受击优先——连击归零、最后事件保持 hit，并把 hit 移到事件末尾，
  // 避免 eat 的播报/连击覆盖受击反馈（分数与已吃条数照常保留）。
  if (hits > state.hits) {
    combo = 0;
    comboMs = 0;
    lastEvent = 'hit';
    lastPoints = 0;
    lastTier = hitTier;
    lastCombo = 0;
    const hitIndex = events.indexOf('hit');
    if (hitIndex >= 0 && hitIndex !== events.length - 1) {
      events.splice(hitIndex, 1);
      events.push('hit');
    }
  }

  let rngState = state.rngState;
  let nextId = state.nextId;
  let spawned = 0;
  while (fish.length < spec.fish && spawned < 4) {
    const res = spawnFish(rngState, pr, px, py, fish, spec, nextId);
    fish.push(res.fish);
    rngState = res.rngState;
    nextId = res.nextId;
    spawned += 1;
  }

  let status: StateArcadeGrow['status'] = 'playing';
  let endedReason: GrowEndedReason = '';
  let lastReason: '' | 'time' | 'hit' = '';
  if (lives <= 0) {
    status = 'over';
    endedReason = 'hit';
    lastReason = 'hit';
    lastEvent = 'over';
    lastTier = hitTier;
    lastPoints = 0;
    lastCombo = 0;
    events.push('over');
  } else if (remainingMs <= 0) {
    status = 'over';
    endedReason = 'time';
    lastReason = 'time';
    lastEvent = 'over';
    lastPoints = 0;
    lastCombo = 0;
    events.push('over');
  } else if (lastEvent === '' && hitTier >= 0) {
    lastEvent = 'hit';
    lastTier = hitTier;
    lastPoints = 0;
    lastCombo = 0;
  }

  return {
    state: {
      ...state,
      status,
      endedReason,
      remainingMs,
      elapsedMs,
      score,
      combo,
      bestCombo,
      comboMs,
      eaten,
      hits,
      lives,
      invulnMs,
      rngState,
      nextId,
      fish,
      player: { x: px, y: py, targetX, targetY, r: pr, dir },
      lastEvent,
      lastPoints,
      lastTier,
      lastCombo,
      lastReason,
    },
    events,
  };
}

export function dispatchArcadeGrow(state: StateArcadeGrow, action: ActionArcadeGrow): ResultArcadeGrow {
  if (action.type === 'reset') {
    return {
      state: { ...createStateArcadeGrow({ duration: state.duration, difficulty: state.difficulty }, state.seed), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (action.type === 'move') return moveAction(state, action);
  if (action.type === 'tick') return tickAction(state, action.ms);
  return { state, events: [] };
}

export function arcadeGrowSignature(state: Pick<StateArcadeGrow, 'duration' | 'difficulty'>): string {
  return `${state.duration}:${state.difficulty}`;
}