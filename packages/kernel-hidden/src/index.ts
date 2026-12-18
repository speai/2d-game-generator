import { Rng } from '@games/core';

export type HiddenScene = 'desk' | 'garage';
export type HiddenCount = 3 | 5 | 8;

export interface ConfigHidden {
  scene?: HiddenScene;
  items?: HiddenCount;
}

export interface ResolvedHiddenConfig {
  scene: HiddenScene;
  items: HiddenCount;
}

export interface HiddenItem {
  id: number;
  key: string;
  name: string;
  glyph: string;
  x: number;
  y: number;
  found: boolean;
}

export interface StateHidden {
  cfg: ResolvedHiddenConfig;
  items: HiddenItem[];
  found: number;
  total: number;
  mistakes: number;
  status: 'playing' | 'won';
}

export type ActionHidden = { type: 'find'; id: number } | { type: 'miss' };

export type EventHidden =
  | { type: 'found'; id: number; remaining: number }
  | { type: 'miss'; mistakes: number }
  | { type: 'won'; mistakes: number }
  | { type: 'invalid' };

export interface ResultHidden {
  state: StateHidden;
  events: EventHidden[];
}

interface ItemSpec {
  key: string;
  name: string;
  glyph: string;
}

const DESK_ITEMS: readonly ItemSpec[] = [
  { key: 'key', name: '黄铜钥匙', glyph: '🔑' },
  { key: 'clip', name: '回形针', glyph: '📎' },
  { key: 'pencil', name: '铅笔', glyph: '✏️' },
  { key: 'coin', name: '硬币', glyph: '🪙' },
  { key: 'book', name: '书签', glyph: '🔖' },
  { key: 'cup', name: '茶杯', glyph: '🍵' },
  { key: 'bell', name: '铃铛', glyph: '🔔' },
  { key: 'star', name: '星星', glyph: '⭐' },
];

const GARAGE_ITEMS: readonly ItemSpec[] = [
  { key: 'wrench', name: '扳手', glyph: '🔧' },
  { key: 'nut', name: '螺母', glyph: '🔩' },
  { key: 'bolt', name: '螺栓', glyph: '⚙️' },
  { key: 'hammer', name: '锤子', glyph: '🔨' },
  { key: 'lamp', name: '灯泡', glyph: '💡' },
  { key: 'battery', name: '电池', glyph: '🔋' },
  { key: 'plug', name: '插头', glyph: '🔌' },
  { key: 'magnet', name: '磁铁', glyph: '🧲' },
];

export function normalizeConfigHidden(cfg: ConfigHidden = {}): ResolvedHiddenConfig {
  const scene: HiddenScene = cfg.scene === 'garage' ? 'garage' : 'desk';
  const items: HiddenCount = cfg.items === 3 || cfg.items === 8 ? cfg.items : 5;
  return { scene, items };
}

export function createStateHidden(cfg: ConfigHidden = {}, seed = 1): StateHidden {
  const r = normalizeConfigHidden(cfg);
  const pool = r.scene === 'garage' ? GARAGE_ITEMS : DESK_ITEMS;
  const rng = new Rng(seed >>> 0);
  // 5x4 grid of cells; distinct cells with a tiny bounded jitter keep items separated on every viewport.
  const cells = Array.from({ length: 20 }, (_, i) => i);
  const chosen = rng.shuffle(cells).slice(0, r.items);
  const items: HiddenItem[] = chosen.map((cell, index) => {
    const cx = cell % 5;
    const cy = Math.floor(cell / 5);
    const spec = pool[index % pool.length] as ItemSpec;
    return {
      id: index,
      key: spec.key,
      name: spec.name,
      glyph: spec.glyph,
      x: Math.round((cx + 0.5) * 20),
      y: Math.round((cy + 0.5) * 25),
      found: false,
    };
  });
  return { cfg: r, items, found: 0, total: items.length, mistakes: 0, status: 'playing' };
}

export function dispatchHidden(state: StateHidden, action: ActionHidden): ResultHidden {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  if (action.type === 'miss') {
    const mistakes = state.mistakes + 1;
    return { state: { ...state, mistakes }, events: [{ type: 'miss', mistakes }] };
  }
  const item = state.items.find((i) => i.id === action.id);
  if (!item || item.found) return { state, events: [{ type: 'invalid' }] };
  const items = state.items.map((i) => (i.id === action.id ? { ...i, found: true } : i));
  const found = state.found + 1;
  const events: EventHidden[] = [{ type: 'found', id: action.id, remaining: state.total - found }];
  const status = found >= state.total ? 'won' : 'playing';
  if (status === 'won') events.push({ type: 'won', mistakes: state.mistakes });
  return { state: { ...state, items, found, status }, events };
}

export function hiddenScore(state: StateHidden): number {
  if (state.status !== 'won') return state.found * 20;
  return Math.max(0, state.total * 100 - state.mistakes * 15);
}