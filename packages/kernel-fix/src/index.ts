/**
 * kernel-fix — deterministic "pick the right tool, press and hold to repair" kernel.
 *
 * Three original scenes (sink / window / shelf) each contain nine repair spots, three per tool
 * (cloth, screwdriver, wrench). Selecting the tool and holding the matching spot fills the hold
 * meter; completing it earns points and grows the streak bonus. A wrong tool costs points and
 * two seconds. Releasing early resets the current hold. Pure state, no DOM / timers.
 */

import { holdProgress, streakBonus } from '@games/interact';

export type FixScene = 'sink' | 'window' | 'shelf';
export type FixDifficulty = 'easy' | 'normal' | 'hard';
export type FixTool = 'cloth' | 'screwdriver' | 'wrench';

export const FIX_WRONG_POINTS = 15;
export const FIX_WRONG_PENALTY_MS = 2000;

export interface FixToolDef {
  id: FixTool;
  name: string;
}

export const FIX_TOOLS: readonly FixToolDef[] = [
  { id: 'cloth', name: '抹布' },
  { id: 'screwdriver', name: '螺丝刀' },
  { id: 'wrench', name: '扳手' },
];

export interface FixSpotDef {
  id: string;
  tool: FixTool;
  label: string;
  /** Center position as a percentage of the scene frame (0–100). */
  x: number;
  y: number;
}

export interface FixSceneDef {
  id: FixScene;
  name: string;
  spots: readonly FixSpotDef[];
}

export const FIX_SCENES: Record<FixScene, FixSceneDef> = {
  sink: {
    id: 'sink',
    name: '厨房水槽',
    spots: [
      { id: 'sink-1', tool: 'cloth', label: '镜面水渍', x: 20, y: 22 },
      { id: 'sink-2', tool: 'screwdriver', label: '水龙头底座', x: 50, y: 22 },
      { id: 'sink-3', tool: 'wrench', label: '角阀接口', x: 80, y: 22 },
      { id: 'sink-4', tool: 'cloth', label: '台面水痕', x: 20, y: 50 },
      { id: 'sink-5', tool: 'wrench', label: '排水弯管', x: 50, y: 50 },
      { id: 'sink-6', tool: 'cloth', label: '瓷砖水汽', x: 80, y: 50 },
      { id: 'sink-7', tool: 'screwdriver', label: '柜门合页', x: 20, y: 78 },
      { id: 'sink-8', tool: 'wrench', label: '下水接口', x: 50, y: 80 },
      { id: 'sink-9', tool: 'screwdriver', label: '抽屉滑轨', x: 80, y: 78 },
    ],
  },
  window: {
    id: 'window',
    name: '书房窗台',
    spots: [
      { id: 'window-1', tool: 'cloth', label: '玻璃手印', x: 20, y: 22 },
      { id: 'window-2', tool: 'screwdriver', label: '窗把手螺丝', x: 50, y: 22 },
      { id: 'window-3', tool: 'wrench', label: '窗撑螺母', x: 80, y: 22 },
      { id: 'window-4', tool: 'cloth', label: '窗台积灰', x: 20, y: 50 },
      { id: 'window-5', tool: 'screwdriver', label: '窗锁片', x: 50, y: 50 },
      { id: 'window-6', tool: 'wrench', label: '合页螺栓', x: 80, y: 50 },
      { id: 'window-7', tool: 'cloth', label: '纱窗浮灰', x: 20, y: 78 },
      { id: 'window-8', tool: 'screwdriver', label: '窗框螺钉', x: 50, y: 80 },
      { id: 'window-9', tool: 'wrench', label: '限位器螺母', x: 80, y: 78 },
    ],
  },
  shelf: {
    id: 'shelf',
    name: '阳台花架',
    spots: [
      { id: 'shelf-1', tool: 'cloth', label: '层板水印', x: 20, y: 22 },
      { id: 'shelf-2', tool: 'screwdriver', label: '层板托螺丝', x: 50, y: 22 },
      { id: 'shelf-3', tool: 'wrench', label: '立柱螺母', x: 80, y: 22 },
      { id: 'shelf-4', tool: 'cloth', label: '花盆泥点', x: 20, y: 50 },
      { id: 'shelf-5', tool: 'screwdriver', label: '横梁螺丝', x: 50, y: 50 },
      { id: 'shelf-6', tool: 'wrench', label: '斜杆螺栓', x: 80, y: 50 },
      { id: 'shelf-7', tool: 'cloth', label: '玻璃浮灰', x: 20, y: 78 },
      { id: 'shelf-8', tool: 'screwdriver', label: '挂钩螺丝', x: 50, y: 80 },
      { id: 'shelf-9', tool: 'wrench', label: '底脚调节螺母', x: 80, y: 78 },
    ],
  },
};

export const FIX_SCENE_ORDER: readonly FixScene[] = ['sink', 'window', 'shelf'];
export const FIX_DIFFICULTY_ORDER: readonly FixDifficulty[] = ['easy', 'normal', 'hard'];

export interface FixDifficultyDef {
  id: FixDifficulty;
  name: string;
  seconds: number;
  holdMs: number;
}

export const FIX_DIFFICULTIES: Record<FixDifficulty, FixDifficultyDef> = {
  easy: { id: 'easy', name: '轻松 75 秒', seconds: 75, holdMs: 520 },
  normal: { id: 'normal', name: '标准 60 秒', seconds: 60, holdMs: 680 },
  hard: { id: 'hard', name: '困难 50 秒', seconds: 50, holdMs: 840 },
};

export interface ConfigFix {
  scene: FixScene;
  difficulty: FixDifficulty;
}

export interface FixSpotState extends FixSpotDef {
  done: boolean;
}

export interface FixLast {
  spot: string;
  tool: FixTool;
  correct: boolean;
  points: number;
}

export interface StateFix {
  config: ConfigFix;
  scene: FixScene;
  difficulty: FixDifficulty;
  spots: FixSpotState[];
  selectedTool: FixTool | null;
  activeSpotId: string | null;
  holdTargetMs: number;
  holdElapsedMs: number;
  status: 'playing' | 'done';
  cleared: boolean;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  totalSpots: number;
  fixed: number;
  mistakes: number;
  combo: number;
  bestCombo: number;
  score: number;
  last: FixLast | null;
}

export type FixCommand =
  | { type: 'select'; tool: string }
  | { type: 'holdStart'; spot: string }
  | { type: 'holdEnd' };

export type FixEvent =
  | { type: 'select'; tool: FixTool | null }
  | { type: 'needTool' }
  | { type: 'holdStart'; spot: string; tool: FixTool }
  | { type: 'holdEnd'; spot: string }
  | {
      type: 'fixed';
      spot: string;
      tool: FixTool;
      label: string;
      points: number;
      combo: number;
      score: number;
      fixed: number;
      remainingSpots: number;
    }
  | {
      type: 'wrong';
      spot: string;
      tool: FixTool;
      expected: FixTool;
      mistakes: number;
      penaltyMs: number;
      score: number;
    }
  | {
      type: 'done';
      cleared: boolean;
      score: number;
      fixed: number;
      totalSpots: number;
      mistakes: number;
      bestCombo: number;
      elapsedMs: number;
      remainingMs: number;
    };

export interface FixStep {
  state: StateFix;
  events: FixEvent[];
}

export function normalizeConfigFix(raw?: { scene?: unknown; difficulty?: unknown } | null): ConfigFix {
  const s = raw?.scene;
  const scene: FixScene = s === 'window' || s === 'shelf' ? s : 'sink';
  const difficulty: FixDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  return { scene, difficulty };
}

export function createStateFix(_seed: number, rawConfig?: { scene?: unknown; difficulty?: unknown } | null): StateFix {
  const config = normalizeConfigFix(rawConfig);
  const sceneDef = FIX_SCENES[config.scene];
  const diff = FIX_DIFFICULTIES[config.difficulty];
  const spots: FixSpotState[] = sceneDef.spots.map((sp) => ({ ...sp, done: false }));
  const totalMs = diff.seconds * 1000;
  return {
    config,
    scene: config.scene,
    difficulty: config.difficulty,
    spots,
    selectedTool: null,
    activeSpotId: null,
    holdTargetMs: diff.holdMs,
    holdElapsedMs: 0,
    status: 'playing',
    cleared: false,
    totalMs,
    remainingMs: totalMs,
    elapsedMs: 0,
    totalSpots: spots.length,
    fixed: 0,
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    last: null,
  };
}

function cloneState(s: StateFix): StateFix {
  return {
    ...s,
    config: { ...s.config },
    spots: s.spots.map((sp) => ({ ...sp })),
    last: s.last ? { ...s.last } : null,
  };
}

export function fixRemainingSpots(state: StateFix): number {
  return state.totalSpots - state.fixed;
}

/** Progress ratio (0–1) of the currently held spot. */
export function fixHoldRatio(state: StateFix): number {
  if (!state.activeSpotId || state.holdTargetMs <= 0) return 0;
  return Math.min(1, Math.max(0, state.holdElapsedMs / state.holdTargetMs));
}

function toolName(tool: FixTool): string {
  return FIX_TOOLS.find((t) => t.id === tool)?.name ?? tool;
}

export function fixToolLabel(tool: FixTool): string {
  return toolName(tool);
}

function doneEvent(state: StateFix, cleared: boolean): Extract<FixEvent, { type: 'done' }> {
  return {
    type: 'done',
    cleared,
    score: state.score,
    fixed: state.fixed,
    totalSpots: state.totalSpots,
    mistakes: state.mistakes,
    bestCombo: state.bestCombo,
    elapsedMs: state.elapsedMs,
    remainingMs: state.remainingMs,
  };
}

export function dispatchFix(state: StateFix, command: FixCommand): FixStep {
  const events: FixEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'select') {
    const tool = FIX_TOOLS.find((t) => t.id === command.tool);
    if (!tool) return { state: next, events };
    next.selectedTool = next.selectedTool === tool.id ? null : tool.id;
    events.push({ type: 'select', tool: next.selectedTool });
    return { state: next, events };
  }

  if (command.type === 'holdStart') {
    const idx = next.spots.findIndex((sp) => sp.id === command.spot);
    if (idx < 0) return { state: next, events };
    const spot = next.spots[idx] as FixSpotState;
    if (spot.done) return { state: next, events };
    if (!next.selectedTool) {
      events.push({ type: 'needTool' });
      return { state: next, events };
    }
    if (next.selectedTool !== spot.tool) {
      next.mistakes += 1;
      next.combo = 0;
      next.score = Math.max(0, next.score - FIX_WRONG_POINTS);
      const penaltyMs = Math.min(FIX_WRONG_PENALTY_MS, next.remainingMs);
      next.remainingMs -= penaltyMs;
      next.activeSpotId = null;
      next.holdElapsedMs = 0;
      next.last = { spot: spot.id, tool: next.selectedTool, correct: false, points: 0 };
      events.push({
        type: 'wrong',
        spot: spot.id,
        tool: next.selectedTool,
        expected: spot.tool,
        mistakes: next.mistakes,
        penaltyMs,
        score: next.score,
      });
      if (next.remainingMs <= 0) {
        next.status = 'done';
        next.cleared = false;
        events.push(doneEvent(next, false));
      }
      return { state: next, events };
    }
    // Correct tool: (re)start the hold on this spot from zero.
    next.activeSpotId = spot.id;
    next.holdElapsedMs = 0;
    events.push({ type: 'holdStart', spot: spot.id, tool: spot.tool });
    return { state: next, events };
  }

  if (command.type === 'holdEnd') {
    if (!next.activeSpotId) return { state: next, events };
    const spotId = next.activeSpotId;
    next.activeSpotId = null;
    next.holdElapsedMs = 0;
    events.push({ type: 'holdEnd', spot: spotId });
    return { state: next, events };
  }

  return { state: next, events };
}

export function tickFix(state: StateFix, dtMs: number): FixStep {
  const events: FixEvent[] = [];
  if (state.status !== 'playing') return { state, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state, events };

  const next: StateFix = { ...state, remainingMs: Math.max(0, state.remainingMs - dt), elapsedMs: state.elapsedMs + dt };
  if (next.remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    next.activeSpotId = null;
    next.holdElapsedMs = 0;
    events.push(doneEvent(next, false));
    return { state: next, events };
  }

  if (next.activeSpotId) {
    const idx = next.spots.findIndex((sp) => sp.id === next.activeSpotId);
    const spot = idx >= 0 ? next.spots[idx] : undefined;
    if (!spot || spot.done) {
      next.activeSpotId = null;
      next.holdElapsedMs = 0;
      return { state: next, events };
    }
    const hold = holdProgress(next.holdElapsedMs, dt, next.holdTargetMs, true);
    next.holdElapsedMs = hold.elapsedMs;
    if (hold.done) {
      next.spots = next.spots.map((sp, i) => (i === idx ? { ...sp, done: true } : sp));
      next.fixed += 1;
      next.combo += 1;
      next.bestCombo = Math.max(next.bestCombo, next.combo);
      const points = 100 + streakBonus(next.combo);
      next.score += points;
      next.last = { spot: spot.id, tool: spot.tool, correct: true, points };
      next.activeSpotId = null;
      next.holdElapsedMs = 0;
      events.push({
        type: 'fixed',
        spot: spot.id,
        tool: spot.tool,
        label: spot.label,
        points,
        combo: next.combo,
        score: next.score,
        fixed: next.fixed,
        remainingSpots: fixRemainingSpots(next),
      });
      if (next.fixed >= next.totalSpots) {
        next.status = 'done';
        next.cleared = true;
        events.push(doneEvent(next, true));
      }
    }
  }
  return { state: next, events };
}