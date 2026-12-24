import { Rng } from '@games/core';

export type RogueStat = 'damage' | 'block' | 'maxHp' | 'gold';

export interface RogueModifier {
  id: string;
  label: string;
  stat: RogueStat;
  kind: 'add' | 'mul';
  value: number;
}

export interface RogueRunConfig {
  maxHp?: number;
  gold?: number;
  floors?: number;
}

export interface RogueRunState {
  seed: number;
  rngState: number;
  hp: number;
  maxHp: number;
  gold: number;
  floor: number;
  totalFloors: number;
  relics: string[];
  modifiers: RogueModifier[];
  status: 'active' | 'victory' | 'dead';
}

export interface RogueReward {
  id: string;
  label: string;
  description: string;
  modifier?: RogueModifier;
  heal?: number;
  gold?: number;
}

export const ROGUE_REWARD_POOL: readonly RogueReward[] = [
  { id: 'whetstone', label: '磨刀石', description: '伤害 +2', modifier: { id: 'whetstone', label: '磨刀石', stat: 'damage', kind: 'add', value: 2 } },
  { id: 'iron-plate', label: '铁甲片', description: '护盾 +2', modifier: { id: 'iron-plate', label: '铁甲片', stat: 'block', kind: 'add', value: 2 } },
  { id: 'ruby', label: '生命宝石', description: '最大生命 +8 并回复 8', modifier: { id: 'ruby', label: '生命宝石', stat: 'maxHp', kind: 'add', value: 8 }, heal: 8 },
  { id: 'war-banner', label: '战旗', description: '伤害 ×1.25', modifier: { id: 'war-banner', label: '战旗', stat: 'damage', kind: 'mul', value: 1.25 } },
  { id: 'gold-pouch', label: '钱袋', description: '立刻获得 25 金币', gold: 25 },
  { id: 'bread', label: '干粮', description: '回复 12 生命', heal: 12 },
  { id: 'tower-shield', label: '塔盾', description: '护盾 ×1.25', modifier: { id: 'tower-shield', label: '塔盾', stat: 'block', kind: 'mul', value: 1.25 } },
  { id: 'lucky-coin', label: '幸运币', description: '金币收益 +50%', modifier: { id: 'lucky-coin', label: '幸运币', stat: 'gold', kind: 'mul', value: 1.5 } },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function createRun(seed: number, cfg: RogueRunConfig = {}): RogueRunState {
  const maxHp = Math.max(1, Math.floor(cfg.maxHp ?? 40));
  const floors = Math.max(1, Math.floor(cfg.floors ?? 3));
  const s = seed >>> 0;
  return {
    seed: s,
    rngState: s,
    hp: maxHp,
    maxHp,
    gold: Math.max(0, Math.floor(cfg.gold ?? 0)),
    floor: 1,
    totalFloors: floors,
    relics: [],
    modifiers: [],
    status: 'active',
  };
}

/** Effective stat after all modifiers: additions first, then multipliers in acquisition order. */
export function statValue(state: RogueRunState, stat: RogueStat, base: number): number {
  let add = 0;
  let mul = 1;
  for (const m of state.modifiers) {
    if (m.stat !== stat) continue;
    if (m.kind === 'add') add += m.value;
    else mul *= m.value;
  }
  return Math.max(0, Math.round((base + add) * mul * 100) / 100);
}

export function applyModifier(state: RogueRunState, modifier: RogueModifier): RogueRunState {
  const modifiers = state.modifiers.filter((m) => m.id !== modifier.id);
  modifiers.push({ ...modifier });
  const next: RogueRunState = { ...state, modifiers, relics: modifiers.map((m) => m.id) };
  if (modifier.stat === 'maxHp' && modifier.kind === 'add') {
    next.maxHp += modifier.value;
  }
  return next;
}

export function damageRun(state: RogueRunState, amount: number): RogueRunState {
  if (state.status !== 'active') return state;
  const dmg = Math.max(0, Math.floor(amount));
  const hp = clamp(state.hp - dmg, 0, state.maxHp);
  return { ...state, hp, status: hp <= 0 ? 'dead' : state.status };
}

export function healRun(state: RogueRunState, amount: number): RogueRunState {
  if (state.status !== 'active') return state;
  return { ...state, hp: clamp(state.hp + Math.max(0, Math.floor(amount)), 0, state.maxHp) };
}

export function addGold(state: RogueRunState, amount: number): RogueRunState {
  const gain = Math.max(0, Math.round(statValue(state, 'gold', amount)));
  return { ...state, gold: state.gold + gain };
}

/** Draw `count` distinct rewards from the pool using the run's persisted RNG state. */
export function pickRewards(state: RogueRunState, count = 3): { state: RogueRunState; rewards: RogueReward[] } {
  const rng = new Rng(state.rngState);
  const pool = ROGUE_REWARD_POOL.filter((r) => !r.modifier || r.modifier.stat !== 'maxHp' || r.modifier.value > 0);
  const shuffled = rng.shuffle(pool);
  return { state: { ...state, rngState: rng.state }, rewards: shuffled.slice(0, Math.max(1, Math.min(count, shuffled.length))) };
}

export function takeReward(state: RogueRunState, reward: RogueReward): RogueRunState {
  if (state.status !== 'active') return state;
  let next = state;
  if (reward.modifier) next = applyModifier(next, reward.modifier);
  if (reward.heal) next = healRun(next, reward.heal);
  if (reward.gold) next = addGold(next, reward.gold);
  return next;
}

export function advanceFloor(state: RogueRunState): RogueRunState {
  if (state.status !== 'active') return state;
  if (state.floor >= state.totalFloors) return { ...state, status: 'victory' };
  return { ...state, floor: state.floor + 1 };
}
// ---------- XP, level curve & upgrade draft helpers (0.33.0) ----------
// Shared by survivor-like / arena roguelikes: a deterministic level curve and
// a distinct three-choice draft drawn from a persisted RNG state.

export interface LevelState {
  level: number;
  xp: number;
  xpToNext: number;
}

/** XP required to advance from `level` to `level + 1` (level 1 → 2 costs 14). */
export function xpToNext(level: number): number {
  const l = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return 14 + (l - 1) * 10;
}

export function createLevelState(level = 1): LevelState {
  const l = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return { level: l, xp: 0, xpToNext: xpToNext(l) };
}

export interface GrantXpResult {
  state: LevelState;
  levelsGained: number;
}

/** Add XP and resolve any number of level-ups; leftover XP carries over. */
export function grantXp(state: LevelState, amount: number): GrantXpResult {
  const gain = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  let level = Math.max(1, Math.floor(state.level));
  let xp = Math.max(0, Math.floor(state.xp)) + gain;
  let levelsGained = 0;
  let need = xpToNext(level);
  while (xp >= need) {
    xp -= need;
    level += 1;
    levelsGained += 1;
    need = xpToNext(level);
  }
  return { state: { level, xp, xpToNext: need }, levelsGained };
}

export interface Draftable {
  id: string;
}

export interface DraftOptions {
  /** Options that must not be offered (e.g. already at max stacks). */
  exclude?: readonly string[];
}

/**
 * Draw up to `count` distinct options from `pool` without mutating it, using
 * the supplied persisted RNG state. Returns the advanced state so callers can
 * chain drafts deterministically.
 */
export function pickUpgradeOptions<T extends Draftable>(
  rngState: number,
  pool: readonly T[],
  count = 3,
  opts: DraftOptions = {},
): { rngState: number; options: T[] } {
  const excluded = new Set(opts.exclude ?? []);
  const available = pool.filter((item) => !excluded.has(item.id));
  const rng = new Rng(rngState);
  const shuffled = rng.shuffle(available);
  const n = Math.max(0, Math.min(Math.floor(count), shuffled.length));
  return { rngState: rng.state, options: shuffled.slice(0, n) };
}
