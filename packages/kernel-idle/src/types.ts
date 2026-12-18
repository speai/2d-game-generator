export type IdleTheme = 'bakery' | 'garden' | 'mine';
export type IdlePace = 'relaxed' | 'normal' | 'brisk';
export type IdleUpgradeId = 'click' | 'gen1' | 'gen2' | 'gen3';
export type IdleStatus = 'playing';

export interface IdleUpgradeDef {
  readonly id: IdleUpgradeId;
  readonly name: string;
  readonly desc: string;
  /** Cost of the first level. */
  readonly baseCost: number;
  /** Cost multiplier per owned level. */
  readonly growth: number;
  /** Added to each tap when owned (clicker only). */
  readonly clickAdd?: number;
  /** Added to income per second per level (generators only). */
  readonly perSec?: number;
}

export interface IdleThemeDef {
  readonly id: IdleTheme;
  readonly label: string;
  readonly icon: string;
  /** Name of the produced resource, e.g. 面包. */
  readonly unit: string;
  readonly tapLabel: string;
  readonly upgrades: readonly IdleUpgradeDef[];
}

export interface IdlePaceDef {
  readonly id: IdlePace;
  readonly label: string;
  readonly note: string;
  /** Multiplier on all income and tap power. */
  readonly mult: number;
  /** Longest offline period that still pays out. */
  readonly offlineCapMs: number;
}

export interface ConfigIdle {
  theme?: IdleTheme;
  pace?: IdlePace;
}

export interface StateIdle {
  readonly theme: IdleTheme;
  readonly pace: IdlePace;
  readonly coins: number;
  /** Lifetime earnings across prestiges. */
  readonly totalEarned: number;
  /** Earnings since the last prestige. */
  readonly runEarned: number;
  readonly clicks: number;
  readonly buys: number;
  readonly levels: Readonly<Record<IdleUpgradeId, number>>;
  /** Prestige stars; each grants +10% to all production. */
  readonly stars: number;
  readonly prestiges: number;
  readonly status: IdleStatus;
}

export type CommandIdle =
  | { readonly type: 'click' }
  | { readonly type: 'buy'; readonly id: string }
  | { readonly type: 'prestige' }
  | { readonly type: 'collectOffline'; readonly elapsedMs: number };

export type EventIdle =
  | { readonly type: 'click'; readonly gained: number }
  | { readonly type: 'buy'; readonly id: IdleUpgradeId; readonly level: number; readonly cost: number }
  | { readonly type: 'prestige'; readonly gained: number; readonly stars: number }
  | { readonly type: 'offline'; readonly gained: number; readonly seconds: number; readonly capped: boolean }
  | { readonly type: 'invalid'; readonly reason: 'range' | 'unknown' | 'poor' | 'not-enough' };