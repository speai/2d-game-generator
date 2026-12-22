import { createRng } from '@games/drill';

export type HatchPool = 'meadow' | 'ocean' | 'star';
export type HatchRarityMode = 'common' | 'rare';
export type CreatureRarity = 'common' | 'rare' | 'epic';

export const HATCH_POOL_LABEL: Record<HatchPool, string> = {
  meadow: '草原蛋',
  ocean: '海洋蛋',
  star: '星空蛋',
};

/** Short pool name used in the creature book. */
export const HATCH_POOL_SHORT: Record<HatchPool, string> = {
  meadow: '草原',
  ocean: '海洋',
  star: '星空',
};

export const HATCH_MODE_LABEL: Record<HatchRarityMode, string> = {
  common: '普通蛋',
  rare: '稀有蛋',
};

export const HATCH_RARITY_LABEL: Record<CreatureRarity, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
};

/** Idle coins per second contributed by one hatched creature of each rarity. */
export const HATCH_RARITY_POWER: Record<CreatureRarity, number> = {
  common: 1,
  rare: 2,
  epic: 4,
};

/** Rarity odds (percent) for the two egg qualities: [common, rare, epic]. */
export const HATCH_ODDS: Record<HatchRarityMode, readonly [number, number, number]> = {
  common: [70, 24, 6],
  rare: [40, 40, 20],
};

export const HATCH_WARMTH_MAX = 100;
/** Warmth added by one tap (轻敲暖蛋) before incubator bonuses. */
export const HATCH_BASE_TAP = 12;
export const HATCH_TAP_PER_LEVEL = 4;
export const HATCH_UPGRADE_BASE = 25;
export const HATCH_UPGRADE_GROWTH = 1.6;
export const HATCH_UPGRADE_MAX = 10;
/** Offline earnings cap: 8 hours. */
export const HATCH_OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;
/** Passive income (coins / s): base + power * 0.6 + incubator * 0.5. */
export const HATCH_RATE_BASE = 2;
export const HATCH_RATE_PER_POWER = 0.6;
export const HATCH_RATE_PER_LEVEL = 0.5;
/** Coins granted when an egg hatches: 5 x rarity power. */
export const HATCH_HATCH_BONUS = 5;
export const HATCH_DEFAULT_SEED = 20261222;

export interface HatchConfig {
  pool: HatchPool;
  rarity: HatchRarityMode;
}

export function normalizeConfigIdleHatch(raw: unknown): HatchConfig {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pool: HatchPool = g.pool === 'ocean' || g.pool === 'star' ? g.pool : 'meadow';
  const rarity: HatchRarityMode = g.rarity === 'rare' ? 'rare' : 'common';
  return { pool, rarity };
}

export interface HatchCreature {
  id: string;
  pool: HatchPool;
  name: string;
}

/** Four original creatures per egg pool (3 x 4 = 12). */
export const HATCH_CREATURES: Record<HatchPool, readonly HatchCreature[]> = {
  meadow: [
    { id: 'deer', pool: 'meadow', name: '萌芽鹿' },
    { id: 'sheep', pool: 'meadow', name: '绵云羊' },
    { id: 'bunny', pool: 'meadow', name: '蒲公英兔' },
    { id: 'fox', pool: 'meadow', name: '蜜糖狐' },
  ],
  ocean: [
    { id: 'octopus', pool: 'ocean', name: '泡泡章鱼' },
    { id: 'clam', pool: 'ocean', name: '珍珠贝' },
    { id: 'seahorse', pool: 'ocean', name: '珊瑚海马' },
    { id: 'lantern', pool: 'ocean', name: '灯笼鱼' },
  ],
  star: [
    { id: 'cat', pool: 'star', name: '星尘猫' },
    { id: 'owl', pool: 'star', name: '月牙猫头鹰' },
    { id: 'rabbit', pool: 'star', name: '流星兔' },
    { id: 'dragon', pool: 'star', name: '极光龙' },
  ],
};

export function hatchCreature(pool: HatchPool, id: string): HatchCreature | undefined {
  return HATCH_CREATURES[pool].find((c) => c.id === id);
}

export function hatchRate(state: Pick<StateIdleHatch, 'collectionPower' | 'incubator'>): number {
  return (
    HATCH_RATE_BASE +
    HATCH_RATE_PER_POWER * Math.max(0, state.collectionPower) +
    HATCH_RATE_PER_LEVEL * Math.max(0, state.incubator)
  );
}

export function hatchTapPower(incubator: number): number {
  return HATCH_BASE_TAP + HATCH_TAP_PER_LEVEL * Math.max(0, Math.min(HATCH_UPGRADE_MAX, Math.floor(incubator)));
}

export function hatchUpgradeCost(incubator: number): number {
  return Math.ceil(HATCH_UPGRADE_BASE * Math.pow(HATCH_UPGRADE_GROWTH, Math.max(0, Math.floor(incubator))));
}

/** Rarity roll against the configured odds; `percent` is in [0, 100). */
export function hatchRollRarity(mode: HatchRarityMode, percent: number): CreatureRarity {
  const odds = HATCH_ODDS[mode];
  const p = Math.max(0, Math.min(99.9999, percent));
  if (p < odds[0]) return 'common';
  if (p < odds[0] + odds[1]) return 'rare';
  return 'epic';
}

export type HatchEvent = '' | 'warm' | 'hatch' | 'upgrade' | 'refuse' | 'collect' | 'reset';
export type HatchRefuse = '' | 'coins' | 'max';

export interface StateIdleHatch {
  pool: HatchPool;
  rarity: HatchRarityMode;
  seed: number;
  rngState: number;
  /** Warmth of the egg currently being warmed, 0 .. 100. */
  warmth: number;
  incubator: number;
  coins: number;
  totalCoins: number;
  collectionPower: number;
  hatched: Record<string, number>;
  taps: number;
  hatches: number;
  upgrades: number;
  elapsedMs: number;
  lastEvent: HatchEvent;
  lastGain: number;
  lastCreature: string;
  lastCreatureName: string;
  lastRarity: '' | CreatureRarity;
  lastIsNew: boolean;
  lastRefused: HatchRefuse;
  lastCapped: boolean;
  lastCollectMs: number;
}

export type ActionIdleHatch =
  | { type: 'warm' }
  | { type: 'upgrade' }
  | { type: 'tick'; ms: number }
  | { type: 'collect'; ms: number }
  | { type: 'reset' };

export interface ResultIdleHatch {
  state: StateIdleHatch;
  events: string[];
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function stepSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
}

const DEFAULT_SEED = HATCH_DEFAULT_SEED;

export function createStateIdleHatch(raw?: unknown, seed: number = DEFAULT_SEED): StateIdleHatch {
  const cfg = normalizeConfigIdleHatch(raw);
  const seedOut = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : DEFAULT_SEED;
  return {
    pool: cfg.pool,
    rarity: cfg.rarity,
    seed: seedOut,
    rngState: stepSeed(seedOut),
    warmth: 0,
    incubator: 0,
    coins: 0,
    totalCoins: 0,
    collectionPower: 0,
    hatched: {},
    taps: 0,
    hatches: 0,
    upgrades: 0,
    elapsedMs: 0,
    lastEvent: '',
    lastGain: 0,
    lastCreature: '',
    lastCreatureName: '',
    lastRarity: '',
    lastIsNew: false,
    lastRefused: '',
    lastCapped: false,
    lastCollectMs: 0,
  };
}

function warmAction(state: StateIdleHatch): ResultIdleHatch {
  const power = hatchTapPower(state.incubator);
  const warmth = state.warmth + power;
  if (warmth < HATCH_WARMTH_MAX) {
    return {
      state: { ...state, warmth, taps: state.taps + 1, lastEvent: 'warm', lastGain: 0, lastRefused: '', lastCapped: false },
      events: ['warm'],
    };
  }
  // Hatch! One deterministic RNG draw for rarity, one for the creature.
  const rngState = stepSeed(state.rngState);
  const rng = createRng(rngState);
  const rarityRoll = hatchRollRarity(state.rarity, rng() * 100);
  const list = HATCH_CREATURES[state.pool];
  const idx = Math.min(list.length - 1, Math.floor(rng() * list.length));
  const creature = list[idx] as HatchCreature;
  const isNew = !(state.hatched[creature.id] > 0);
  const powerGain = HATCH_RARITY_POWER[rarityRoll];
  const bonus = HATCH_HATCH_BONUS * powerGain;
  const coins = round2(state.coins + bonus);
  const totalCoins = round2(state.totalCoins + bonus);
  const events = ['hatch'];
  if (isNew) events.push('new');
  return {
    state: {
      ...state,
      rngState,
      warmth: 0,
      taps: state.taps + 1,
      hatches: state.hatches + 1,
      coins,
      totalCoins,
      collectionPower: state.collectionPower + powerGain,
      hatched: { ...state.hatched, [creature.id]: (state.hatched[creature.id] ?? 0) + 1 },
      lastEvent: 'hatch',
      lastGain: bonus,
      lastCreature: creature.id,
      lastCreatureName: creature.name,
      lastRarity: rarityRoll,
      lastIsNew: isNew,
      lastRefused: '',
      lastCapped: false,
    },
    events,
  };
}

function upgradeAction(state: StateIdleHatch): ResultIdleHatch {
  if (state.incubator >= HATCH_UPGRADE_MAX) {
    return { state: { ...state, lastEvent: 'refuse', lastRefused: 'max', lastGain: 0 }, events: ['refuse'] };
  }
  const cost = hatchUpgradeCost(state.incubator);
  if (state.coins + 1e-9 < cost) {
    return { state: { ...state, lastEvent: 'refuse', lastRefused: 'coins', lastGain: 0 }, events: ['refuse'] };
  }
  return {
    state: {
      ...state,
      coins: round2(state.coins - cost),
      incubator: state.incubator + 1,
      upgrades: state.upgrades + 1,
      lastEvent: 'upgrade',
      lastRefused: '',
      lastGain: 0,
      lastCapped: false,
    },
    events: ['upgrade'],
  };
}

function gainAction(state: StateIdleHatch, rawMs: number, kind: 'tick' | 'collect'): ResultIdleHatch {
  const req = Math.max(0, Math.floor(Number(rawMs) || 0));
  if (!req) return { state, events: [] };
  const capped = kind === 'collect' && req > HATCH_OFFLINE_CAP_MS;
  const ms = kind === 'collect' ? Math.min(req, HATCH_OFFLINE_CAP_MS) : req;
  const gain = round2((hatchRate(state) * ms) / 1000);
  const coins = round2(state.coins + gain);
  const totalCoins = round2(state.totalCoins + gain);
  if (kind === 'tick') {
    return { state: { ...state, coins, totalCoins, elapsedMs: state.elapsedMs + ms }, events: [] };
  }
  return {
    state: {
      ...state,
      coins,
      totalCoins,
      elapsedMs: state.elapsedMs + ms,
      lastEvent: 'collect',
      lastGain: gain,
      lastCapped: capped,
      lastCollectMs: ms,
      lastRefused: '',
    },
    events: capped ? ['collect', 'capped'] : ['collect'],
  };
}

export function dispatchIdleHatch(state: StateIdleHatch, action: ActionIdleHatch): ResultIdleHatch {
  if (action.type === 'reset') {
    return {
      state: { ...createStateIdleHatch({ pool: state.pool, rarity: state.rarity }, state.seed), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (action.type === 'warm') return warmAction(state);
  if (action.type === 'upgrade') return upgradeAction(state);
  if (action.type === 'tick') return gainAction(state, action.ms, 'tick');
  if (action.type === 'collect') return gainAction(state, action.ms, 'collect');
  return { state, events: [] };
}

export function idleHatchSignature(state: Pick<StateIdleHatch, 'pool' | 'rarity'>): string {
  return `${state.pool}:${state.rarity}`;
}

// ---------- persistence helpers (localStorage snapshot) ----------

export interface IdleHatchSave {
  v: 1;
  pool: HatchPool;
  rarity: HatchRarityMode;
  seed: number;
  rngState: number;
  warmth: number;
  incubator: number;
  coins: number;
  totalCoins: number;
  collectionPower: number;
  hatched: Record<string, number>;
  taps: number;
  hatches: number;
  upgrades: number;
  elapsedMs: number;
}

export function serializeIdleHatch(state: StateIdleHatch): IdleHatchSave {
  return {
    v: 1,
    pool: state.pool,
    rarity: state.rarity,
    seed: state.seed,
    rngState: state.rngState,
    warmth: state.warmth,
    incubator: state.incubator,
    coins: state.coins,
    totalCoins: state.totalCoins,
    collectionPower: state.collectionPower,
    hatched: { ...state.hatched },
    taps: state.taps,
    hatches: state.hatches,
    upgrades: state.upgrades,
    elapsedMs: state.elapsedMs,
  };
}

/** Rebuild a saved game, falling back to a fresh state on any invalid field. */
export function restoreIdleHatch(raw: unknown, saved: unknown, seed: number = DEFAULT_SEED): StateIdleHatch {
  const cfg = normalizeConfigIdleHatch(raw);
  const base = createStateIdleHatch(cfg, seed);
  if (!saved || typeof saved !== 'object') return base;
  const s = saved as Record<string, unknown>;
  if (s.v !== 1 || s.pool !== cfg.pool || s.rarity !== cfg.rarity) return base;
  const num = (v: unknown, fallback: number, lo: number, hi: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
  const hatched: Record<string, number> = {};
  if (s.hatched && typeof s.hatched === 'object') {
    for (const c of HATCH_CREATURES[cfg.pool]) {
      const n = (s.hatched as Record<string, unknown>)[c.id];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) hatched[c.id] = Math.floor(n);
    }
  }
  const savedSeed = num(s.seed, seed, 1, 0xffffffff);
  return {
    ...base,
    seed: Math.floor(savedSeed),
    rngState: Math.floor(num(s.rngState, base.rngState, 0, 0xffffffff)) || base.rngState,
    warmth: Math.round(num(s.warmth, 0, 0, HATCH_WARMTH_MAX - 1) * 10) / 10,
    incubator: Math.floor(num(s.incubator, 0, 0, HATCH_UPGRADE_MAX)),
    coins: round2(num(s.coins, 0, 0, 1e12)),
    totalCoins: round2(num(s.totalCoins, 0, 0, 1e12)),
    collectionPower: Math.floor(num(s.collectionPower, 0, 0, 1e9)),
    hatched,
    taps: Math.floor(num(s.taps, 0, 0, 1e9)),
    hatches: Math.floor(num(s.hatches, 0, 0, 1e9)),
    upgrades: Math.floor(num(s.upgrades, 0, 0, 1e9)),
    elapsedMs: Math.floor(num(s.elapsedMs, 0, 0, 1e12)),
  };
}