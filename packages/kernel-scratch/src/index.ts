/**
 * kernel-scratch — deterministic scratch-to-reveal ("restore the picture") kernel.
 *
 * The play surface is a 24×32 coverage mask over the 360×520 logical stage. Scrubbing
 * reveals mask cells (point or interpolated stroke). Once coverage reaches the target the
 * scene is restored and the run ends. Pure state: no Canvas / DOM / timers.
 */

import { createMask, maskCoverage, maskCount, maskReveal, strokeReveal, type GridMask } from '@games/brush';

export type ScratchScene = 'starry' | 'coast' | 'garden';

export const SCRATCH_W = 360;
export const SCRATCH_H = 520;
export const SCRATCH_COLS = 24;
export const SCRATCH_ROWS = 32;
export const SCRATCH_RADIUS = 30;
export const SCRATCH_TARGET = 0.82;

export interface ScratchSceneDef {
  id: ScratchScene;
  name: string;
  hint: string;
}

export const SCRATCH_SCENES: Record<ScratchScene, ScratchSceneDef> = {
  starry: { id: 'starry', name: '星空小屋', hint: '擦开雾气，看看山坡上的小屋' },
  coast: { id: 'coast', name: '海边灯塔', hint: '擦开雾气，让灯塔重新亮起来' },
  garden: { id: 'garden', name: '花园秋千', hint: '擦开雾气，找回花园的颜色' },
};

export const SCRATCH_SCENE_ORDER: readonly ScratchScene[] = ['starry', 'coast', 'garden'];

export interface ConfigScratch {
  scene: ScratchScene;
}

export interface StateScratch {
  config: ConfigScratch;
  scene: ScratchScene;
  cols: number;
  rows: number;
  /** 0/1 mask of revealed cells (row-major). */
  mask: Uint8Array;
  status: 'playing' | 'done';
  revealed: number;
  total: number;
  /** 0..1 revealed fraction. */
  coverage: number;
  target: number;
  elapsedMs: number;
  strokes: number;
  lastAdded: number;
}

export type ScratchCommand = {
  type: 'scrub';
  /** Logical stage coordinates (0..360 / 0..520). */
  x: number;
  y: number;
  /** Optional previous pointer position to interpolate a continuous stroke. */
  fromX?: number;
  fromY?: number;
  /** Logical brush radius in px (defaults to SCRATCH_RADIUS). */
  radius?: number;
};

export type ScratchEvent =
  | { type: 'scrub'; added: number; revealed: number; coverage: number; strokes: number }
  | { type: 'done'; coverage: number; elapsedMs: number; strokes: number };

export interface ScratchStep {
  state: StateScratch;
  events: ScratchEvent[];
}

export function normalizeConfigScratch(raw?: { scene?: unknown } | null): ConfigScratch {
  const scene: ScratchScene = raw?.scene === 'coast' || raw?.scene === 'garden' ? raw.scene : 'starry';
  return { scene };
}

function toMask(state: StateScratch): GridMask {
  return { cols: state.cols, rows: state.rows, cells: state.mask };
}

export function createStateScratch(seed: number, rawConfig?: { scene?: unknown } | null): StateScratch {
  const config = normalizeConfigScratch(rawConfig);
  const mask = createMask(SCRATCH_COLS, SCRATCH_ROWS);
  void seed;
  return {
    config,
    scene: config.scene,
    cols: SCRATCH_COLS,
    rows: SCRATCH_ROWS,
    mask: mask.cells,
    status: 'playing',
    revealed: 0,
    total: SCRATCH_COLS * SCRATCH_ROWS,
    coverage: 0,
    target: SCRATCH_TARGET,
    elapsedMs: 0,
    strokes: 0,
    lastAdded: 0,
  };
}

function cloneState(s: StateScratch): StateScratch {
  return {
    ...s,
    config: { ...s.config },
    mask: s.mask.slice(),
  };
}

function clampLogical(v: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > max ? max : v;
}

export function scratchPercent(state: StateScratch): number {
  return Math.max(0, Math.min(100, Math.round(state.coverage * 100)));
}

export function scratchTargetPercent(state: StateScratch): number {
  return Math.round(state.target * 100);
}

export function dispatchScratch(state: StateScratch, command: ScratchCommand): ScratchStep {
  const events: ScratchEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  if (command.type !== 'scrub') return { state: next, events };

  const radius = Math.max(6, Math.min(120, Number.isFinite(command.radius) ? (command.radius as number) : SCRATCH_RADIUS));
  const rx = radius / SCRATCH_W;
  const ry = radius / SCRATCH_H;
  const x = clampLogical(command.x, SCRATCH_W) / SCRATCH_W;
  const y = clampLogical(command.y, SCRATCH_H) / SCRATCH_H;
  const mask = toMask(next);
  let added = 0;
  const hasFrom = Number.isFinite(command.fromX) && Number.isFinite(command.fromY);
  if (hasFrom) {
    const fx = clampLogical(command.fromX as number, SCRATCH_W) / SCRATCH_W;
    const fy = clampLogical(command.fromY as number, SCRATCH_H) / SCRATCH_H;
    // Normalized step: ~6px along the shorter axis so fast swipes stay continuous.
    added = strokeReveal(mask, { x: fx, y: fy }, { x, y }, rx, ry, 6 / Math.min(SCRATCH_W, SCRATCH_H));
  } else {
    added = maskReveal(mask, x, y, rx, ry);
  }
  next.revealed = maskCount(mask);
  next.coverage = maskCoverage(mask);
  next.lastAdded = added;
  if (added > 0) next.strokes += 1;
  events.push({ type: 'scrub', added, revealed: next.revealed, coverage: next.coverage, strokes: next.strokes });

  if (next.revealed > 0 && next.coverage >= next.target - 1e-9) {
    next.status = 'done';
    events.push({ type: 'done', coverage: next.coverage, elapsedMs: next.elapsedMs, strokes: next.strokes });
  }
  return { state: next, events };
}

export function tickScratch(state: StateScratch, dtMs: number): StateScratch {
  if (state.status !== 'playing') return state;
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return state;
  return { ...state, elapsedMs: state.elapsedMs + dt };
}