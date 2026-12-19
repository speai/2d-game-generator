// @games/kernel-stack — timing-based block stacking arcade kernel (0.17.0).
// A block slides back and forth across a 100-unit wide world. Dropping it on
// the top block keeps the overlapping slice; a near-centre drop snaps as a
// "perfect" and extends the combo. The kernel is pure and deterministic:
// callers feed milliseconds via { type: 'tick' } and drop with { type: 'drop' }.

export type StackDifficulty = 'easy' | 'normal' | 'hard';
export type StackStyle = 'solid' | 'prism';
export type StackStatus = 'playing' | 'over';

export const STACK_WORLD_W = 100;
export const STACK_BASE_WIDTH = 46;
export const STACK_MIN_OVERLAP = 0.5;
export const STACK_MAX_TICK_MS = 250;
export const STACK_BALANCE_POINTS = 10;
export const STACK_PERFECT_BASE = 20;
export const STACK_PERFECT_STEP = 5;
export const STACK_PERFECT_COMBO_CAP = 5;

export interface ConfigStack {
  difficulty?: unknown;
  blockStyle?: unknown;
}

export interface NormalizedConfigStack {
  difficulty: StackDifficulty;
  blockStyle: StackStyle;
}

export interface StackBlock {
  /** Left edge in world units (0..100). */
  readonly x: number;
  readonly w: number;
  /** True when this block was snapped with a perfect drop. */
  readonly perfect: boolean;
}

export interface StackMoving {
  readonly x: number;
  readonly w: number;
  readonly dir: 1 | -1;
}

export interface StateStack {
  readonly difficulty: StackDifficulty;
  readonly blockStyle: StackStyle;
  /** Index 0 is the fixed base block; each later entry is a dropped block. */
  readonly blocks: readonly StackBlock[];
  readonly moving: StackMoving;
  readonly score: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly drops: number;
  readonly status: StackStatus;
}

export type StackCommand = { type: 'tick'; ms: number } | { type: 'drop' };

export type StackEvent =
  | {
      type: 'placed';
      perfect: boolean;
      overlap: number;
      scoreDelta: number;
      score: number;
      combo: number;
      drops: number;
      blocks: number;
    }
  | { type: 'over'; reason: 'miss' | 'narrow'; score: number; drops: number; bestCombo: number };

export interface StackStep {
  state: StateStack;
  events: StackEvent[];
}

export function normalizeConfigStack(raw?: ConfigStack | null): NormalizedConfigStack {
  const d = raw?.difficulty;
  const difficulty: StackDifficulty = d === 'easy' || d === 'hard' ? d : 'normal';
  const blockStyle: StackStyle = raw?.blockStyle === 'prism' ? 'prism' : 'solid';
  return { difficulty, blockStyle };
}

/** World units per second at the current stack height. */
export function stackSpeed(difficulty: StackDifficulty, drops: number): number {
  const base = difficulty === 'easy' ? 26 : difficulty === 'hard' ? 52 : 38;
  const n = Math.max(0, Math.floor(drops));
  const ramp = 1 + Math.min(0.6, n * 0.02);
  return base * ramp;
}

/** Half-width of the perfect snap window around the top block's left edge. */
export function stackPerfectTolerance(difficulty: StackDifficulty): number {
  return difficulty === 'easy' ? 2.4 : difficulty === 'hard' ? 1.3 : 1.8;
}

export function stackDropPoints(perfect: boolean, combo: number): number {
  if (!perfect) return STACK_BALANCE_POINTS;
  const c = Math.max(1, Math.floor(combo));
  return STACK_PERFECT_BASE + Math.min(c - 1, STACK_PERFECT_COMBO_CAP) * STACK_PERFECT_STEP;
}

function movingFor(blocks: readonly StackBlock[]): StackMoving {
  const width = blocks[blocks.length - 1]!.w;
  // Base level (1 block) launches from the left, then alternate sides.
  const fromLeft = blocks.length % 2 === 1;
  return { x: fromLeft ? 0 : STACK_WORLD_W - width, w: width, dir: fromLeft ? 1 : -1 };
}

export function createStateStack(raw?: ConfigStack | null): StateStack {
  const cfg = normalizeConfigStack(raw);
  const baseX = (STACK_WORLD_W - STACK_BASE_WIDTH) / 2;
  const blocks: StackBlock[] = [{ x: baseX, w: STACK_BASE_WIDTH, perfect: false }];
  return {
    difficulty: cfg.difficulty,
    blockStyle: cfg.blockStyle,
    blocks,
    moving: movingFor(blocks),
    score: 0,
    combo: 0,
    bestCombo: 0,
    drops: 0,
    status: 'playing',
  };
}

export function dispatchStack(state: StateStack, cmd: StackCommand): StackStep {
  switch (cmd.type) {
    case 'tick': {
      if (state.status !== 'playing' || !(cmd.ms > 0)) return { state, events: [] };
      const dt = Math.min(STACK_MAX_TICK_MS, cmd.ms);
      if (!(dt > 0)) return { state, events: [] };
      const speed = stackSpeed(state.difficulty, state.drops);
      const maxX = Math.max(0, STACK_WORLD_W - state.moving.w);
      let x = state.moving.x + state.moving.dir * speed * (dt / 1000);
      let dir: 1 | -1 = state.moving.dir;
      for (let guard = 0; guard < 4 && (x < 0 || x > maxX); guard++) {
        if (x < 0) {
          x = -x;
          dir = 1;
        } else if (x > maxX) {
          x = maxX - (x - maxX);
          dir = -1;
        }
      }
      x = Math.max(0, Math.min(maxX, x));
      return { state: { ...state, moving: { ...state.moving, x, dir } }, events: [] };
    }
    case 'drop': {
      if (state.status !== 'playing') return { state, events: [] };
      const prev = state.blocks[state.blocks.length - 1]!;
      const cur = state.moving;
      const dx = cur.x - prev.x;
      const tolerance = stackPerfectTolerance(state.difficulty);
      const perfect = Math.abs(dx) <= tolerance;
      if (perfect) {
        const combo = state.combo + 1;
        const scoreDelta = stackDropPoints(true, combo);
        const block: StackBlock = { x: prev.x, w: prev.w, perfect: true };
        const blocks = [...state.blocks, block];
        const score = state.score + scoreDelta;
        const drops = state.drops + 1;
        const next: StateStack = {
          ...state,
          blocks,
          moving: movingFor(blocks),
          score,
          combo,
          bestCombo: Math.max(state.bestCombo, combo),
          drops,
        };
        return {
          state: next,
          events: [
            {
              type: 'placed',
              perfect: true,
              overlap: prev.w,
              scoreDelta,
              score,
              combo,
              drops,
              blocks: blocks.length,
            },
          ],
        };
      }
      const lo = Math.max(prev.x, cur.x);
      const hi = Math.min(prev.x + prev.w, cur.x + cur.w);
      const overlap = hi - lo;
      if (overlap <= 0) {
        const next: StateStack = { ...state, status: 'over' };
        return {
          state: next,
          events: [{ type: 'over', reason: 'miss', score: state.score, drops: state.drops, bestCombo: state.bestCombo }],
        };
      }
      if (overlap < STACK_MIN_OVERLAP) {
        const next: StateStack = { ...state, status: 'over' };
        return {
          state: next,
          events: [{ type: 'over', reason: 'narrow', score: state.score, drops: state.drops, bestCombo: state.bestCombo }],
        };
      }
      const block: StackBlock = { x: lo, w: overlap, perfect: false };
      const blocks = [...state.blocks, block];
      const scoreDelta = stackDropPoints(false, 0);
      const score = state.score + scoreDelta;
      const drops = state.drops + 1;
      const next: StateStack = {
        ...state,
        blocks,
        moving: movingFor(blocks),
        score,
        combo: 0,
        drops,
      };
      return {
        state: next,
        events: [
          {
            type: 'placed',
            perfect: false,
            overlap,
            scoreDelta,
            score,
            combo: 0,
            drops,
            blocks: blocks.length,
          },
        ],
      };
    }
    default:
      return { state, events: [] };
  }
}