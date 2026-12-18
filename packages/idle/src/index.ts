export interface IdleDef {
  /** Currency earned per second at level 0. */
  baseRate: number;
  /** Cost of the first upgrade. */
  baseCost: number;
  /** Cost multiplier per level (> 1). */
  costGrowth: number;
  /** Extra rate per upgrade level. */
  ratePerLevel: number;
  /** Multiplier applied to rate for one manual click (default 1 second worth). */
  clickFactor?: number;
  /** Offline earnings cap in ms (default 8h). */
  offlineCapMs?: number;
}

export interface IdleState {
  level: number;
  /** Spendable balance. */
  balance: number;
  totalEarned: number;
  clicks: number;
  /** Timestamp of the last accrual. */
  lastAt: number;
}

export const DEFAULT_OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;

export function createIdleState(now = 0): IdleState {
  return { level: 0, balance: 0, totalEarned: 0, clicks: 0, lastAt: now };
}

export function idleRate(def: IdleDef, level: number): number {
  return def.baseRate + Math.max(0, level) * def.ratePerLevel;
}

export function upgradeCost(def: IdleDef, level: number): number {
  return Math.ceil(def.baseCost * Math.pow(def.costGrowth, Math.max(0, level)));
}

/**
 * Accrue idle income for the time since `lastAt`, capped by `def.offlineCapMs`.
 * Always moves `lastAt` to `now`, even when capped.
 */
export function collectIdle(state: IdleState, def: IdleDef, now: number): { state: IdleState; earned: number; capped: boolean } {
  const cap = def.offlineCapMs ?? DEFAULT_OFFLINE_CAP_MS;
  const elapsed = Math.max(0, now - state.lastAt);
  const counted = Math.min(elapsed, cap);
  const earned = (idleRate(def, state.level) * counted) / 1000;
  const rounded = Math.floor(earned * 100) / 100;
  return {
    state: {
      ...state,
      balance: state.balance + rounded,
      totalEarned: state.totalEarned + rounded,
      lastAt: Math.max(state.lastAt, now),
    },
    earned: rounded,
    capped: elapsed > cap,
  };
}

/** One manual click adds `clickFactor` seconds of production (default 1s). */
export function clickIdle(state: IdleState, def: IdleDef): { state: IdleState; gained: number } {
  const gained = idleRate(def, state.level) * (def.clickFactor ?? 1);
  return {
    state: {
      ...state,
      balance: state.balance + gained,
      totalEarned: state.totalEarned + gained,
      clicks: state.clicks + 1,
    },
    gained,
  };
}

export function buyUpgrade(state: IdleState, def: IdleDef): { state: IdleState; ok: boolean; cost: number } {
  const cost = upgradeCost(def, state.level);
  if (state.balance < cost) return { state, ok: false, cost };
  return {
    state: { ...state, level: state.level + 1, balance: state.balance - cost },
    ok: true,
    cost,
  };
}

export function spendIdle(state: IdleState, amount: number): { state: IdleState; ok: boolean } {
  const cost = Math.max(0, amount);
  if (state.balance < cost) return { state, ok: false };
  return { state: { ...state, balance: state.balance - cost }, ok: true };
}

export function addIdleCurrency(state: IdleState, amount: number): IdleState {
  const gain = Math.max(0, amount);
  return { ...state, balance: state.balance + gain, totalEarned: state.totalEarned + gain };
}

export function formatIdle(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const v = Math.max(0, value);
  if (v < 1000) return v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.floor(v));
  const units = ['K', 'M', 'B', 'T'];
  let n = v;
  let i = -1;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)}${units[i]}`;
}