import { collectIdle, createIdleState, type IdleDef, type IdleState } from '@games/idle';

export type FarmSize = 3 | 4;
export type FarmSeason = 'spring' | 'autumn';
export type CropId = 'carrot' | 'tomato' | 'pumpkin';

export interface ConfigFarm {
  size?: FarmSize;
  season?: FarmSeason;
}

export interface ResolvedFarmConfig {
  size: FarmSize;
  season: FarmSeason;
}

export interface CropDef {
  id: CropId;
  name: string;
  glyph: string;
  cost: number;
  growMs: number;
  reward: number;
}

export const CROPS: readonly CropDef[] = [
  { id: 'carrot', name: '胡萝卜', glyph: '🥕', cost: 2, growMs: 2500, reward: 5 },
  { id: 'tomato', name: '番茄', glyph: '🍅', cost: 5, growMs: 4200, reward: 12 },
  { id: 'pumpkin', name: '南瓜', glyph: '🎃', cost: 9, growMs: 6500, reward: 24 },
];

export interface Plot {
  crop: CropId | null;
  progress: number;
}

export interface StateFarm {
  cfg: ResolvedFarmConfig;
  plots: Plot[];
  coins: number;
  selected: CropId;
  harvested: number;
  stand: IdleState;
  standDef: IdleDef;
  lastTickAt: number;
  status: 'playing';
}

export type ActionFarm =
  | { type: 'select'; crop: CropId }
  | { type: 'plant'; index: number }
  | { type: 'harvest'; index: number }
  | { type: 'tick'; now: number };

export type EventFarm =
  | { type: 'planted'; index: number; crop: CropId }
  | { type: 'grown'; index: number }
  | { type: 'harvested'; index: number; crop: CropId; reward: number }
  | { type: 'stand'; earned: number }
  | { type: 'invalid' };

export interface ResultFarm {
  state: StateFarm;
  events: EventFarm[];
}

export function normalizeConfigFarm(cfg: ConfigFarm = {}): ResolvedFarmConfig {
  return {
    size: cfg.size === 4 ? 4 : 3,
    season: cfg.season === 'autumn' ? 'autumn' : 'spring',
  };
}

export function cropDef(id: CropId): CropDef {
  return CROPS.find((c) => c.id === id) as CropDef;
}

export function seasonGrowMs(cfg: ResolvedFarmConfig, crop: CropDef): number {
  const cropScale = cfg.season === 'spring' ? 1 : crop.id === 'pumpkin' ? 0.75 : 0.9;
  return Math.round(crop.growMs * cropScale);
}

export function seasonReward(cfg: ResolvedFarmConfig, crop: CropDef): number {
  const scale = cfg.season === 'autumn' ? 1.25 : 1;
  return Math.round(crop.reward * scale);
}

export function createStateFarm(cfg: ConfigFarm = {}, now = 0): StateFarm {
  const r = normalizeConfigFarm(cfg);
  const count = r.size * r.size;
  return {
    cfg: r,
    plots: Array.from({ length: count }, () => ({ crop: null, progress: 0 })),
    coins: 12,
    selected: 'carrot',
    harvested: 0,
    stand: createIdleState(now),
    standDef: {
      baseRate: r.season === 'autumn' ? 1.4 : 1,
      baseCost: 9999,
      costGrowth: 2,
      ratePerLevel: 0,
      offlineCapMs: 4 * 60 * 60 * 1000,
    },
    lastTickAt: now,
    status: 'playing',
  };
}

export function dispatchFarm(state: StateFarm, action: ActionFarm): ResultFarm {
  if (action.type === 'select') {
    if (!CROPS.some((c) => c.id === action.crop)) return { state, events: [{ type: 'invalid' }] };
    return { state: { ...state, selected: action.crop }, events: [] };
  }
  if (action.type === 'plant') {
    const plot = state.plots[action.index];
    if (!plot || plot.crop !== null) return { state, events: [{ type: 'invalid' }] };
    const crop = cropDef(state.selected);
    if (state.coins < crop.cost) return { state, events: [{ type: 'invalid' }] };
    const plots = state.plots.map((p, i) => (i === action.index ? { crop: crop.id, progress: 0 } : p));
    return {
      state: { ...state, plots, coins: state.coins - crop.cost },
      events: [{ type: 'planted', index: action.index, crop: crop.id }],
    };
  }
  if (action.type === 'harvest') {
    const plot = state.plots[action.index];
    if (!plot || !plot.crop) return { state, events: [{ type: 'invalid' }] };
    const crop = cropDef(plot.crop);
    const required = seasonGrowMs(state.cfg, crop);
    if (plot.progress < required) return { state, events: [{ type: 'invalid' }] };
    const reward = seasonReward(state.cfg, crop);
    const plots = state.plots.map((p, i) => (i === action.index ? { crop: null, progress: 0 } : p));
    return {
      state: { ...state, plots, coins: state.coins + reward, harvested: state.harvested + 1 },
      events: [{ type: 'harvested', index: action.index, crop: crop.id, reward }],
    };
  }
  // tick
  const now = Math.max(state.lastTickAt, action.now);
  const dt = Math.min(60 * 60 * 1000, now - state.lastTickAt);
  const events: EventFarm[] = [];
  const plots = state.plots.map((p, i) => {
    if (!p.crop) return p;
    const required = seasonGrowMs(state.cfg, cropDef(p.crop));
    const nextProgress = Math.min(required, p.progress + dt);
    if (p.progress < required && nextProgress >= required) events.push({ type: 'grown', index: i });
    return { crop: p.crop, progress: nextProgress };
  });
  const standOut = collectIdle(state.stand, state.standDef, now);
  if (standOut.earned > 0) events.push({ type: 'stand', earned: standOut.earned });
  return {
    state: { ...state, plots, stand: standOut.state, coins: state.coins + standOut.earned, lastTickAt: now },
    events,
  };
}

export function farmScore(state: StateFarm): number {
  return state.harvested * 100 + Math.floor(state.coins);
}