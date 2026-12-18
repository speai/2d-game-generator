import { buyUpgrade, clickIdle, collectIdle, createIdleState, idleRate, upgradeCost, type IdleDef, type IdleState } from '@games/idle';

export type MinerRichness = 'low' | 'normal' | 'high';
export type MinerMode = 'calm' | 'active';

export interface ConfigIdleMiner {
  richness?: MinerRichness;
  mode?: MinerMode;
}

export interface ResolvedMinerConfig {
  richness: MinerRichness;
  mode: MinerMode;
}

export interface StateIdleMiner {
  cfg: ResolvedMinerConfig;
  def: IdleDef;
  idle: IdleState;
  depth: number;
  offlineEarned: number;
  status: 'playing';
}

export type ActionIdleMiner =
  | { type: 'mine' }
  | { type: 'tick'; now: number }
  | { type: 'upgrade' };

export type EventIdleMiner =
  | { type: 'mined'; gained: number; depth: number }
  | { type: 'ticked'; earned: number; capped: boolean }
  | { type: 'upgraded'; level: number; cost: number }
  | { type: 'invalid' };

export interface ResultIdleMiner {
  state: StateIdleMiner;
  events: EventIdleMiner[];
}

export function normalizeConfigMiner(cfg: ConfigIdleMiner = {}): ResolvedMinerConfig {
  return {
    richness: cfg.richness === 'low' || cfg.richness === 'high' ? cfg.richness : 'normal',
    mode: cfg.mode === 'active' ? 'active' : 'calm',
  };
}

export function defineMiner(cfg: ConfigIdleMiner = {}): IdleDef {
  const r = normalizeConfigMiner(cfg);
  const rate = r.richness === 'low' ? 1.2 : r.richness === 'high' ? 5 : 2.5;
  const cost = r.richness === 'low' ? 12 : r.richness === 'high' ? 30 : 18;
  return {
    baseRate: rate,
    baseCost: cost,
    costGrowth: 1.55,
    ratePerLevel: rate * 0.9,
    clickFactor: r.mode === 'active' ? 3 : 1.2,
    offlineCapMs: 8 * 60 * 60 * 1000,
  };
}

export function createStateIdleMiner(cfg: ConfigIdleMiner = {}, now = 0): StateIdleMiner {
  const r = normalizeConfigMiner(cfg);
  return { cfg: r, def: defineMiner(r), idle: createIdleState(now), depth: 1, offlineEarned: 0, status: 'playing' };
}

export function minerRate(state: StateIdleMiner): number {
  return idleRate(state.def, state.idle.level);
}

export function minerCost(state: StateIdleMiner): number {
  return upgradeCost(state.def, state.idle.level);
}

export function dispatchIdleMiner(state: StateIdleMiner, action: ActionIdleMiner): ResultIdleMiner {
  if (action.type === 'mine') {
    const out = clickIdle(state.idle, state.def);
    const depth = 1 + Math.floor(out.state.clicks / 8);
    return {
      state: { ...state, idle: out.state, depth },
      events: [{ type: 'mined', gained: out.gained, depth }],
    };
  }
  if (action.type === 'tick') {
    const out = collectIdle(state.idle, state.def, action.now);
    return {
      state: { ...state, idle: out.state, offlineEarned: state.offlineEarned + out.earned },
      events: [{ type: 'ticked', earned: out.earned, capped: out.capped }],
    };
  }
  // upgrade
  const out = buyUpgrade(state.idle, state.def);
  if (!out.ok) return { state, events: [{ type: 'invalid' }] };
  return {
    state: { ...state, idle: out.state },
    events: [{ type: 'upgraded', level: out.state.level, cost: out.cost }],
  };
}

export function minerScore(state: StateIdleMiner): number {
  return Math.floor(state.idle.totalEarned + state.depth * 10);
}