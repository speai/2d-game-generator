/**
 * kernel-fidget — deterministic "pop every bubble" fidget kernel.
 *
 * A sheet of bubbles (5×7 or 7×9) is popped one tap at a time. Popping within 900 ms of
 * the previous pop keeps the combo chain alive; every 5 chain steps add +0.5× (cap 3×).
 * Material only changes the visual motif and base points. Pure state, no DOM / timers.
 */

export type FidgetMaterial = 'bubble' | 'cloud' | 'foam';
export type FidgetSize = 'small' | 'large';

export const FIDGET_COMBO_WINDOW_MS = 900;

export interface FidgetMaterialDef {
  id: FidgetMaterial;
  name: string;
  basePoints: number;
}

export const FIDGET_MATERIALS: Record<FidgetMaterial, FidgetMaterialDef> = {
  bubble: { id: 'bubble', name: '气泡膜', basePoints: 10 },
  cloud: { id: 'cloud', name: '云朵泡', basePoints: 14 },
  foam: { id: 'foam', name: '泡沫粒', basePoints: 8 },
};

export const FIDGET_MATERIAL_ORDER: readonly FidgetMaterial[] = ['bubble', 'cloud', 'foam'];

export interface FidgetSizeDef {
  id: FidgetSize;
  name: string;
  cols: number;
  rows: number;
}

export const FIDGET_SIZES: Record<FidgetSize, FidgetSizeDef> = {
  small: { id: 'small', name: '小张', cols: 5, rows: 7 },
  large: { id: 'large', name: '大张', cols: 7, rows: 9 },
};

export const FIDGET_SIZE_ORDER: readonly FidgetSize[] = ['small', 'large'];

export interface ConfigFidget {
  material: FidgetMaterial;
  size: FidgetSize;
}

export interface StateFidget {
  config: ConfigFidget;
  material: FidgetMaterial;
  size: FidgetSize;
  cols: number;
  rows: number;
  popped: boolean[];
  poppedCount: number;
  total: number;
  score: number;
  combo: number;
  bestCombo: number;
  lastPopMs: number | null;
  elapsedMs: number;
  status: 'playing' | 'done';
  lastIndex: number;
  lastPoints: number;
}

export type FidgetCommand = { type: 'pop'; index: number };

export type FidgetEvent =
  | { type: 'pop'; index: number; combo: number; points: number; score: number; poppedCount: number; total: number }
  | { type: 'done'; score: number; bestCombo: number; elapsedMs: number; total: number };

export interface FidgetStep {
  state: StateFidget;
  events: FidgetEvent[];
}

export function normalizeConfigFidget(raw?: { material?: unknown; size?: unknown } | null): ConfigFidget {
  const m = raw?.material;
  const material: FidgetMaterial = m === 'cloud' || m === 'foam' ? m : 'bubble';
  const size: FidgetSize = raw?.size === 'large' ? 'large' : 'small';
  return { material, size };
}

export function fidgetMultiplier(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 1;
  return Math.min(3, 1 + Math.floor((combo - 1) / 5) * 0.5);
}

export function fidgetRemaining(state: StateFidget): number {
  return Math.max(0, state.total - state.poppedCount);
}

export function createStateFidget(seed: number, rawConfig?: { material?: unknown; size?: unknown } | null): StateFidget {
  const config = normalizeConfigFidget(rawConfig);
  const dims = FIDGET_SIZES[config.size];
  const total = dims.cols * dims.rows;
  void seed;
  return {
    config,
    material: config.material,
    size: config.size,
    cols: dims.cols,
    rows: dims.rows,
    popped: new Array<boolean>(total).fill(false),
    poppedCount: 0,
    total,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lastPopMs: null,
    elapsedMs: 0,
    status: 'playing',
    lastIndex: -1,
    lastPoints: 0,
  };
}

function cloneState(s: StateFidget): StateFidget {
  return { ...s, config: { ...s.config }, popped: s.popped.slice() };
}

export function tickFidget(state: StateFidget, dtMs: number): StateFidget {
  if (state.status !== 'playing') return state;
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return state;
  const elapsedMs = state.elapsedMs + dt;
  let combo = state.combo;
  if (state.lastPopMs !== null && elapsedMs - state.lastPopMs > FIDGET_COMBO_WINDOW_MS) combo = 0;
  return { ...state, elapsedMs, combo };
}

export function dispatchFidget(state: StateFidget, command: FidgetCommand): FidgetStep {
  const events: FidgetEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  if (command.type !== 'pop') return { state: next, events };

  const index = Math.floor(Number(command.index));
  if (!Number.isFinite(index) || index < 0 || index >= next.total) return { state: next, events };
  if (next.popped[index]) return { state: next, events };

  const inWindow = next.lastPopMs !== null && next.elapsedMs - next.lastPopMs <= FIDGET_COMBO_WINDOW_MS;
  next.combo = inWindow ? next.combo + 1 : 1;
  next.bestCombo = Math.max(next.bestCombo, next.combo);
  next.lastPopMs = next.elapsedMs;
  const base = FIDGET_MATERIALS[next.material].basePoints;
  const points = Math.round(base * fidgetMultiplier(next.combo));
  next.popped[index] = true;
  next.poppedCount += 1;
  next.score += points;
  next.lastIndex = index;
  next.lastPoints = points;
  events.push({
    type: 'pop',
    index,
    combo: next.combo,
    points,
    score: next.score,
    poppedCount: next.poppedCount,
    total: next.total,
  });
  if (next.poppedCount >= next.total) {
    next.status = 'done';
    events.push({ type: 'done', score: next.score, bestCombo: next.bestCombo, elapsedMs: next.elapsedMs, total: next.total });
  }
  return { state: next, events };
}