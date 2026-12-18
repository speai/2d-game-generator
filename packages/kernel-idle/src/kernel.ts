import { fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandIdle,
  ConfigIdle,
  EventIdle,
  IdlePace,
  IdlePaceDef,
  IdleTheme,
  IdleThemeDef,
  IdleUpgradeDef,
  IdleUpgradeId,
  StateIdle,
} from './types';

export const KERNEL_ID = 'idle';
export const KERNEL_VERSION = '1.0.0';
export const IDLE_THEME_IDS: readonly IdleTheme[] = ['bakery', 'garden', 'mine'];
export const IDLE_PACE_IDS: readonly IdlePace[] = ['relaxed', 'normal', 'brisk'];
export const IDLE_UPGRADE_IDS: readonly IdleUpgradeId[] = ['click', 'gen1', 'gen2', 'gen3'];
export const BASE_CLICK_POWER = 1;
export const STAR_BONUS = 0.1;
/** Need at least this much `runEarned` before prestiging. */
export const PRESTIGE_MIN_RUN_EARNED = 20000;
export const PRESTIGE_DIVISOR = 1000;
export const HOUR_MS = 3_600_000;

const GROWTH = { click: 1.18, gen1: 1.14, gen2: 1.15, gen3: 1.16 } as const;
const BASE_COSTS = { click: 15, gen1: 25, gen2: 140, gen3: 700 } as const;
const GEN_RATES = { gen1: 0.5, gen2: 3, gen3: 16 } as const;

function upgrades(unit: string, names: readonly [string, string, string, string]): readonly IdleUpgradeDef[] {
  return [
    { id: 'click', name: names[0], desc: `每次点击 ${unit} +1`, baseCost: BASE_COSTS.click, growth: GROWTH.click, clickAdd: 1 },
    { id: 'gen1', name: names[1], desc: `${unit} +0.5/秒`, baseCost: BASE_COSTS.gen1, growth: GROWTH.gen1, perSec: GEN_RATES.gen1 },
    { id: 'gen2', name: names[2], desc: `${unit} +3/秒`, baseCost: BASE_COSTS.gen2, growth: GROWTH.gen2, perSec: GEN_RATES.gen2 },
    { id: 'gen3', name: names[3], desc: `${unit} +16/秒`, baseCost: BASE_COSTS.gen3, growth: GROWTH.gen3, perSec: GEN_RATES.gen3 },
  ];
}

export const IDLE_THEMES: Readonly<Record<IdleTheme, IdleThemeDef>> = {
  bakery: {
    id: 'bakery',
    label: '面包房',
    icon: '🥐',
    unit: '面包',
    tapLabel: '揉一个面团',
    upgrades: upgrades('面包', ['揉面手艺', '小烤箱', '甜品柜', '面包工坊']),
  },
  garden: {
    id: 'garden',
    label: '花园',
    icon: '🌷',
    unit: '花朵',
    tapLabel: '浇一壶水',
    upgrades: upgrades('花朵', ['浇水手艺', '小花圃', '玻璃温室', '蜂巢花园']),
  },
  mine: {
    id: 'mine',
    label: '矿洞',
    icon: '⛏️',
    unit: '矿石',
    tapLabel: '挥一镐',
    upgrades: upgrades('矿石', ['磨利镐头', '矿车轨道', '蒸汽钻机', '深层矿井']),
  },
};

export const IDLE_PACES: Readonly<Record<IdlePace, IdlePaceDef>> = {
  relaxed: { id: 'relaxed', label: '悠闲', note: '收益 ×1，离线最多结算 12 小时', mult: 1, offlineCapMs: 12 * HOUR_MS },
  normal: { id: 'normal', label: '标准', note: '收益 ×1.25，离线最多结算 8 小时', mult: 1.25, offlineCapMs: 8 * HOUR_MS },
  brisk: { id: 'brisk', label: '快节奏', note: '收益 ×1.6，离线最多结算 4 小时', mult: 1.6, offlineCapMs: 4 * HOUR_MS },
};

export interface NormalizedIdleConfig {
  readonly theme: IdleTheme;
  readonly pace: IdlePace;
}

export function normalizeConfigIdle(config: ConfigIdle = {}): NormalizedIdleConfig {
  const theme: IdleTheme = config.theme && (IDLE_THEME_IDS as readonly string[]).includes(config.theme) ? config.theme : 'bakery';
  const pace: IdlePace = config.pace && (IDLE_PACE_IDS as readonly string[]).includes(config.pace) ? config.pace : 'normal';
  return { theme, pace };
}

export function upgradeDef(theme: IdleTheme, id: IdleUpgradeId): IdleUpgradeDef {
  const found = IDLE_THEMES[theme].upgrades.find((u) => u.id === id);
  if (!found) throw new Error(`Unknown idle upgrade: ${id}`);
  return found;
}

function isUpgradeId(id: string): id is IdleUpgradeId {
  return (IDLE_UPGRADE_IDS as readonly string[]).includes(id);
}

export interface IdleStats {
  /** Multiplier from prestige stars. */
  readonly mult: number;
  readonly clickPower: number;
  readonly perSec: number;
  readonly canPrestige: boolean;
  readonly prestigeGain: number;
}

export function idleStats(state: StateIdle): IdleStats {
  const theme = IDLE_THEMES[state.theme];
  const paceMult = IDLE_PACES[state.pace].mult;
  const mult = (1 + STAR_BONUS * state.stars) * paceMult;
  const clickDef = upgradeDef(state.theme, 'click');
  const clickLevel = state.levels.click;
  const clickPower = (BASE_CLICK_POWER + (clickDef.clickAdd ?? 0) * clickLevel) * mult;
  let perSecBase = 0;
  for (const id of IDLE_UPGRADE_IDS) {
    if (id === 'click') continue;
    const def = theme.upgrades.find((u) => u.id === id) as IdleUpgradeDef;
    perSecBase += (def.perSec ?? 0) * state.levels[id];
  }
  const perSec = perSecBase * mult;
  const prestigeGain = Math.floor(Math.sqrt(Math.max(0, state.runEarned) / PRESTIGE_DIVISOR));
  const canPrestige = state.runEarned >= PRESTIGE_MIN_RUN_EARNED && prestigeGain >= 1;
  return { mult, clickPower, perSec, canPrestige, prestigeGain };
}

/** Cost of the next level, or null for an unknown id. */
export function upgradeCost(state: StateIdle, id: string): number | null {
  if (!isUpgradeId(id)) return null;
  const def = upgradeDef(state.theme, id);
  return Math.ceil(def.baseCost * Math.pow(def.growth, state.levels[id]));
}

function invalid(state: StateIdle, reason: Extract<EventIdle, { type: 'invalid' }>['reason']): StepResult<StateIdle, EventIdle> {
  return { state, events: [{ type: 'invalid', reason }] };
}

export function createIdleState(config: ConfigIdle = {}): StateIdle {
  const cfg = normalizeConfigIdle(config);
  return {
    theme: cfg.theme,
    pace: cfg.pace,
    coins: 0,
    totalEarned: 0,
    runEarned: 0,
    clicks: 0,
    buys: 0,
    levels: { click: 0, gen1: 0, gen2: 0, gen3: 0 },
    stars: 0,
    prestiges: 0,
    status: 'playing',
  };
}

function addIncome(state: StateIdle, amount: number): StateIdle {
  if (amount <= 0) return state;
  return {
    ...state,
    coins: state.coins + amount,
    totalEarned: state.totalEarned + amount,
    runEarned: state.runEarned + amount,
  };
}

export const kernelIdle: GameKernel<StateIdle, CommandIdle, EventIdle, ConfigIdle> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(_seed: number, config?: ConfigIdle): StateIdle {
    return createIdleState(config);
  },

  dispatch(state: StateIdle, cmd: CommandIdle): StepResult<StateIdle, EventIdle> {
    if (cmd.type === 'click') {
      const stats = idleStats(state);
      const next = addIncome({ ...state, clicks: state.clicks + 1 }, stats.clickPower);
      return { state: next, events: [{ type: 'click', gained: stats.clickPower }] };
    }
    if (cmd.type === 'buy') {
      if (typeof cmd.id !== 'string' || !isUpgradeId(cmd.id)) return invalid(state, 'unknown');
      const cost = upgradeCost(state, cmd.id) as number;
      if (state.coins + 1e-9 < cost) return invalid(state, 'poor');
      const level = state.levels[cmd.id] + 1;
      const next: StateIdle = {
        ...state,
        coins: Math.max(0, state.coins - cost),
        buys: state.buys + 1,
        levels: { ...state.levels, [cmd.id]: level },
      };
      return { state: next, events: [{ type: 'buy', id: cmd.id, level, cost }] };
    }
    if (cmd.type === 'prestige') {
      const stats = idleStats(state);
      if (!stats.canPrestige) return invalid(state, 'not-enough');
      const next: StateIdle = {
        ...state,
        coins: 0,
        runEarned: 0,
        levels: { click: 0, gen1: 0, gen2: 0, gen3: 0 },
        stars: state.stars + stats.prestigeGain,
        prestiges: state.prestiges + 1,
      };
      return {
        state: next,
        events: [{ type: 'prestige', gained: stats.prestigeGain, stars: next.stars }],
      };
    }
    if (cmd.type === 'collectOffline') {
      if (typeof cmd.elapsedMs !== 'number' || !Number.isFinite(cmd.elapsedMs) || cmd.elapsedMs <= 0) {
        return invalid(state, 'range');
      }
      const cap = IDLE_PACES[state.pace].offlineCapMs;
      const capped = cmd.elapsedMs > cap;
      const effectiveMs = Math.min(cmd.elapsedMs, cap);
      const seconds = effectiveMs / 1000;
      const stats = idleStats(state);
      const gained = stats.perSec * seconds;
      const next = gained > 0 ? addIncome(state, gained) : state;
      return { state: next, events: [{ type: 'offline', gained, seconds, capped }] };
    }
    return invalid(state, 'range');
  },

  tick(state: StateIdle, dtMs: number): StepResult<StateIdle, EventIdle> {
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    const stats = idleStats(state);
    const gained = stats.perSec * (dtMs / 1000);
    if (gained <= 0) return { state, events: [] };
    return { state: addIncome(state, gained), events: [] };
  },

  isTerminal(_state: StateIdle): boolean {
    return false;
  },

  score(state: StateIdle): number {
    return Math.floor(state.totalEarned);
  },

  checksum(state: StateIdle): string {
    return fnv1a(
      [
        'idle',
        state.theme,
        state.pace,
        state.coins.toFixed(4),
        state.totalEarned.toFixed(4),
        state.runEarned.toFixed(4),
        state.clicks,
        state.buys,
        state.levels.click,
        state.levels.gen1,
        state.levels.gen2,
        state.levels.gen3,
        state.stars,
        state.prestiges,
      ].join('|'),
    );
  },
};