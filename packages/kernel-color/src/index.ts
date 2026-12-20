/**
 * kernel-color — deterministic color-by-number puzzle kernel.
 *
 * Three original 10×10 pixel-art maps (flower / cat / sailboat) are authored inside this
 * package; connected same-number cells become one tap-to-fill zone. Pick a palette color,
 * tap a zone: matching numbers fill it (+10), wrong numbers cost points and count as a
 * mistake. Filling every zone ends the picture. Pure state, no DOM / Canvas / timers.
 */

import { labelRegions, regionCells } from '@games/brush';

export type ColorPatternId = 'flower' | 'cat' | 'sailboat';
export type ColorPaletteId = 'fresh' | 'warm';

export const COLOR_W = 360;
export const COLOR_H = 520;
export const COLOR_GRID = 10;
export const COLOR_MAX_NUMBER = 5;

export interface ColorPatternDef {
  id: ColorPatternId;
  name: string;
  /** Row-major 10×10 map: 0 = background, 1..5 = color number. */
  map: readonly number[];
}

const FLOWER_MAP: readonly number[] = [
  0, 0, 0, 0, 1, 1, 0, 0, 0, 0,
  0, 0, 0, 1, 1, 1, 1, 0, 0, 0,
  0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  0, 0, 1, 2, 2, 2, 2, 1, 0, 0,
  0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  0, 0, 0, 0, 3, 3, 0, 0, 0, 0,
  0, 0, 3, 3, 3, 3, 3, 3, 0, 0,
  0, 0, 0, 3, 3, 3, 3, 0, 0, 0,
  0, 0, 4, 4, 4, 4, 4, 4, 0, 0,
  0, 0, 0, 4, 4, 4, 4, 0, 0, 0,
];

const CAT_MAP: readonly number[] = [
  1, 0, 0, 0, 0, 0, 0, 0, 0, 1,
  1, 1, 0, 0, 0, 0, 0, 0, 1, 1,
  1, 3, 1, 1, 1, 1, 1, 1, 3, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  0, 1, 2, 1, 1, 1, 1, 2, 1, 0,
  0, 1, 1, 1, 1, 1, 1, 1, 1, 0,
  0, 0, 1, 1, 4, 4, 1, 1, 0, 0,
  0, 0, 1, 1, 1, 1, 1, 1, 0, 0,
  0, 0, 0, 1, 1, 1, 1, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const SAILBOAT_MAP: readonly number[] = [
  0, 0, 0, 0, 4, 0, 0, 0, 0, 0,
  0, 0, 0, 1, 2, 1, 0, 0, 0, 0,
  0, 0, 1, 1, 2, 1, 1, 0, 0, 0,
  0, 1, 1, 1, 2, 1, 1, 1, 0, 0,
  0, 1, 1, 1, 2, 1, 1, 1, 0, 0,
  0, 0, 0, 0, 2, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 2, 0, 0, 0, 0, 0,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
  0, 3, 3, 3, 3, 3, 3, 3, 3, 0,
  0, 0, 3, 3, 3, 3, 3, 3, 0, 0,
];

export const COLOR_PATTERNS: Record<ColorPatternId, ColorPatternDef> = {
  flower: { id: 'flower', name: '小花', map: FLOWER_MAP },
  cat: { id: 'cat', name: '小猫', map: CAT_MAP },
  sailboat: { id: 'sailboat', name: '帆船', map: SAILBOAT_MAP },
};

export const COLOR_PATTERN_ORDER: readonly ColorPatternId[] = ['flower', 'cat', 'sailboat'];

export interface ColorPaletteDef {
  id: ColorPaletteId;
  name: string;
  /** Color number (1..5) → hex. */
  colors: Readonly<Record<number, string>>;
}

export const COLOR_PALETTES: Record<ColorPaletteId, ColorPaletteDef> = {
  fresh: {
    id: 'fresh',
    name: '清新',
    colors: { 1: '#38bdf8', 2: '#fbbf24', 3: '#34d399', 4: '#fb7185', 5: '#a78bfa' },
  },
  warm: {
    id: 'warm',
    name: '暖阳',
    colors: { 1: '#fb923c', 2: '#facc15', 3: '#2dd4bf', 4: '#f87171', 5: '#c084fc' },
  },
};

export const COLOR_PALETTE_ORDER: readonly ColorPaletteId[] = ['fresh', 'warm'];

export interface ConfigColor {
  pattern: ColorPatternId;
  palette: ColorPaletteId;
}

export interface ColorZone {
  id: number;
  /** Target color number 1..5. */
  number: number;
  /** Flat cell indices (row-major 10×10). */
  cells: number[];
}

export interface ColorLast {
  zone: number;
  number: number;
  correct: boolean;
  /** Score delta applied by this tap. */
  points: number;
}

export interface StateColor {
  config: ConfigColor;
  pattern: ColorPatternId;
  palette: ColorPaletteId;
  cols: number;
  rows: number;
  cells: number[];
  zones: ColorZone[];
  /** Per-cell zone id, or -1 for background cells. */
  zoneOfCell: number[];
  filled: boolean[];
  selected: number;
  status: 'playing' | 'done';
  score: number;
  mistakes: number;
  filledCount: number;
  totalZones: number;
  elapsedMs: number;
  last: ColorLast | null;
}

export type ColorCommand = { type: 'select'; color: number } | { type: 'fill'; cell: number };

export type ColorEvent =
  | { type: 'select'; color: number }
  | {
      type: 'paint';
      zone: number;
      number: number;
      correct: boolean;
      points: number;
      score: number;
      filledCount: number;
      totalZones: number;
    }
  | { type: 'done'; score: number; mistakes: number; elapsedMs: number; totalZones: number };

export interface ColorStep {
  state: StateColor;
  events: ColorEvent[];
}

export function normalizeConfigColor(raw?: { pattern?: unknown; palette?: unknown } | null): ConfigColor {
  const p = raw?.pattern;
  const pattern: ColorPatternId =
    p === 'flower' || p === 'cat' || p === 'sailboat' ? p : 'flower';
  const palette: ColorPaletteId = raw?.palette === 'warm' ? 'warm' : 'fresh';
  return { pattern, palette };
}

export function zoneColorHex(palette: ColorPaletteId, colorNumber: number): string {
  return COLOR_PALETTES[palette].colors[colorNumber] ?? '#94a3b8';
}

export function colorProgress(state: StateColor): number {
  if (state.totalZones <= 0) return 0;
  return state.filledCount / state.totalZones;
}

export function createStateColor(seed: number, rawConfig?: { pattern?: unknown; palette?: unknown } | null): StateColor {
  void seed;
  const config = normalizeConfigColor(rawConfig);
  const def = COLOR_PATTERNS[config.pattern];
  const cells = Array.from(def.map);
  const regions = labelRegions(cells, COLOR_GRID, COLOR_GRID, 0);
  const zones: ColorZone[] = [];
  for (let id = 0; id < regions.count; id++) {
    const zoneCells = regionCells(regions.labels, id);
    const first = zoneCells[0] ?? 0;
    zones.push({ id, number: cells[first] ?? 1, cells: zoneCells });
  }
  const filled = zones.map(() => false);
  return {
    config,
    pattern: config.pattern,
    palette: config.palette,
    cols: COLOR_GRID,
    rows: COLOR_GRID,
    cells,
    zones,
    zoneOfCell: regions.labels.slice(),
    filled,
    selected: 1,
    status: 'playing',
    score: 0,
    mistakes: 0,
    filledCount: 0,
    totalZones: zones.length,
    elapsedMs: 0,
    last: null,
  };
}

function cloneState(s: StateColor): StateColor {
  return {
    ...s,
    config: { ...s.config },
    cells: s.cells.slice(),
    zones: s.zones.map((z) => ({ ...z, cells: z.cells.slice() })),
    zoneOfCell: s.zoneOfCell.slice(),
    filled: s.filled.slice(),
    last: s.last ? { ...s.last } : null,
  };
}

export function dispatchColor(state: StateColor, command: ColorCommand): ColorStep {
  const events: ColorEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'select') {
    const color = Math.round(Number(command.color));
    if (!Number.isFinite(color) || color < 1 || color > COLOR_MAX_NUMBER) return { state: next, events };
    if (next.selected !== color) {
      next.selected = color;
      events.push({ type: 'select', color });
    }
    return { state: next, events };
  }

  if (command.type === 'fill') {
    const cell = Math.floor(Number(command.cell));
    if (!Number.isFinite(cell) || cell < 0 || cell >= next.cells.length) return { state: next, events };
    const zoneId = next.zoneOfCell[cell] ?? -1;
    if (zoneId < 0) return { state: next, events };
    const zone = next.zones[zoneId];
    if (!zone || next.filled[zoneId]) return { state: next, events };

    const correct = zone.number === next.selected;
    let points = 0;
    if (correct) {
      next.filled[zoneId] = true;
      next.filledCount += 1;
      points = 10;
      next.score += points;
    } else {
      next.mistakes += 1;
      const cost = Math.min(4, next.score);
      points = cost === 0 ? 0 : -cost;
      next.score += points;
    }
    next.last = { zone: zoneId, number: zone.number, correct, points };
    events.push({
      type: 'paint',
      zone: zoneId,
      number: zone.number,
      correct,
      points,
      score: next.score,
      filledCount: next.filledCount,
      totalZones: next.totalZones,
    });
    if (next.filledCount >= next.totalZones) {
      next.status = 'done';
      events.push({
        type: 'done',
        score: next.score,
        mistakes: next.mistakes,
        elapsedMs: next.elapsedMs,
        totalZones: next.totalZones,
      });
    }
    return { state: next, events };
  }

  return { state: next, events };
}

export function tickColor(state: StateColor, dtMs: number): StateColor {
  if (state.status !== 'playing') return state;
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return state;
  return { ...state, elapsedMs: state.elapsedMs + dt };
}