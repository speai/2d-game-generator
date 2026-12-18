import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type { CommandWater, ConfigWater, EventWater, StateWater, StatusWater, WaterMove } from './types';

export const KERNEL_ID = 'grid-water';
export const KERNEL_VERSION = '1.0.0';

const DEFAULT_COLORS = 5;
const DEFAULT_EMPTIES = 2;
const DEFAULT_CAPACITY = 4;
const MAX_GENERATE_ATTEMPTS = 60;
const SOLVER_NODE_LIMIT = 80_000;

/** Clamp/normalize untrusted config. */
export function normalizeConfigWater(config: ConfigWater | undefined): {
  colors: number;
  empties: number;
  capacity: number;
} {
  const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };
  return {
    colors: clamp(config?.colors, 3, 7, DEFAULT_COLORS),
    empties: clamp(config?.empties, 1, 2, DEFAULT_EMPTIES),
    capacity: clamp(config?.capacity, 3, 5, DEFAULT_CAPACITY),
  };
}

/** Number of identical units on top of a tube. */
export function topRun(tube: readonly number[]): number {
  if (tube.length === 0) return 0;
  const top = tube[tube.length - 1] as number;
  let n = 0;
  for (let i = tube.length - 1; i >= 0 && tube[i] === top; i--) n++;
  return n;
}

/** Whether pouring from → to is a legal, useful move. */
export function canPour(
  tubes: readonly (readonly number[])[],
  from: number,
  to: number,
  capacity: number,
): boolean {
  if (from === to || from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return false;
  const src = tubes[from] as readonly number[];
  const dst = tubes[to] as readonly number[];
  if (src.length === 0) return false;
  if (dst.length >= capacity) return false;
  const srcTop = src[src.length - 1] as number;
  if (dst.length === 0) {
    // Moving an already-uniform tube into an empty tube changes nothing meaningful.
    if (topRun(src) === src.length) return false;
    return true;
  }
  return dst[dst.length - 1] === srcTop;
}

export function isSolved(tubes: readonly (readonly number[])[]): boolean {
  for (const tube of tubes) {
    if (tube.length === 0) continue;
    const first = tube[0];
    for (const v of tube) if (v !== first) return false;
  }
  return true;
}

/** Mutates `tubes` in place. Caller must check canPour first. Returns { count, color }. */
function pourInPlace(tubes: number[][], from: number, to: number, capacity: number): { count: number; color: number } {
  const src = tubes[from] as number[];
  const dst = tubes[to] as number[];
  const color = src[src.length - 1] as number;
  const count = Math.min(topRun(src), capacity - dst.length);
  for (let i = 0; i < count; i++) dst.push(src.pop() as number);
  return { count, color };
}

function canonical(tubes: readonly (readonly number[])[]): string {
  return tubes
    .map((t) => t.join(','))
    .sort()
    .join('|');
}

function legalMoves(tubes: readonly (readonly number[])[], capacity: number): WaterMove[] {
  const out: WaterMove[] = [];
  for (let from = 0; from < tubes.length; from++) {
    for (let to = 0; to < tubes.length; to++) {
      if (canPour(tubes, from, to, capacity)) out.push({ from, to });
    }
  }
  // Prefer moves that finish a tube (target becomes full or uniform).
  const score = (m: WaterMove): number => {
    const src = tubes[m.from] as readonly number[];
    const dst = tubes[m.to] as readonly number[];
    const count = Math.min(topRun(src), capacity - dst.length);
    const fillsTube = dst.length + count === capacity;
    const emptiesSource = count === src.length;
    const uniformTarget = dst.length > 0 && dst[dst.length - 1] === src[src.length - 1];
    return (fillsTube ? 3 : 0) + (uniformTarget ? 2 : 0) + (emptiesSource ? 1 : 0);
  };
  return out
    .map((m, i) => ({ m, s: score(m), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.m);
}

/**
 * Depth-first solver with canonical memoization. Returns a list of moves that
 * solves the given tubes, or null when unsolvable (or the node budget is hit).
 */
export function solveWater(tubes: readonly (readonly number[])[], capacity: number): WaterMove[] | null {
  if (isSolved(tubes)) return [];
  const visited = new Set<string>();
  let nodes = 0;

  const dfs = (cur: readonly (readonly number[])[]): WaterMove[] | null => {
    if (++nodes > SOLVER_NODE_LIMIT) return null;
    const key = canonical(cur);
    if (visited.has(key)) return null;
    visited.add(key);
    if (isSolved(cur)) return [];

    const moves = legalMoves(cur, capacity);
    // A tube that becomes uniform and full is "done" — it never needs to be touched again,
    // but moves from it stay legal, so no extra pruning is required for correctness.
    for (const m of moves) {
      const next = cur.map((t) => t.slice());
      pourInPlace(next, m.from, m.to, capacity);
      const sub = dfs(next);
      if (sub) return [m, ...sub];
      if (nodes > SOLVER_NODE_LIMIT) return null;
    }
    return null;
  };

  return dfs(tubes.map((t) => t.slice()));
}

/** Deals a random, guaranteed-solvable arrangement for the given seed & config. */
export function generateTubes(seed: number, config: ConfigWater | undefined): {
  tubes: number[][];
  capacity: number;
  colors: number;
} {
  const cfg = normalizeConfigWater(config);
  const rng = new Rng(seed);
  const pool: number[] = [];
  for (let c = 0; c < cfg.colors; c++) for (let k = 0; k < cfg.capacity; k++) pool.push(c);

  for (let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt++) {
    const shuffled = rng.shuffle(pool);
    const tubes: number[][] = [];
    for (let i = 0; i < cfg.colors; i++) {
      tubes.push(shuffled.slice(i * cfg.capacity, (i + 1) * cfg.capacity));
    }
    for (let e = 0; e < cfg.empties; e++) tubes.push([]);
    if (isSolved(tubes)) continue;
    if (solveWater(tubes, cfg.capacity) !== null) {
      return { tubes, capacity: cfg.capacity, colors: cfg.colors };
    }
  }
  // Extremely unlikely: relax to two empty tubes so the level is still playable and solvable.
  const relaxed = buildRelaxedDeal(rng, cfg.colors, cfg.capacity);
  return { tubes: relaxed, capacity: cfg.capacity, colors: cfg.colors };
}

function buildRelaxedDeal(rng: Rng, colors: number, capacity: number): number[][] {
  // Start from solved tubes and interleave two colors per tube in a mirrored pattern that is
  // known-solvable with two empty tubes; retry shuffles until the solver confirms.
  for (let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt++) {
    const tubes: number[][] = [];
    for (let i = 0; i < colors; i++) {
      const a = i;
      const b = (i + 1) % colors;
      const half = Math.floor(capacity / 2);
      const tube: number[] = [];
      for (let k = 0; k < capacity; k++) tube.push(k < half ? a : b);
      tubes.push(tube);
    }
    tubes.push([], []);
    const perm = rng.shuffle(tubes.map((_, i) => i));
    const arranged = perm.map((i) => tubes[i] as number[]);
    if (!isSolved(arranged) && solveWater(arranged, capacity) !== null) return arranged;
  }
  // Last resort: an explicitly solvable 3-color deal with two empties.
  const cap = capacity;
  const base: number[][] = [];
  for (let i = 0; i < Math.max(3, colors); i++) base.push(new Array<number>(cap).fill(i % Math.max(3, colors)));
  base.push([], []);
  return base;
}

function createInitialState(seed: number, config: ConfigWater = {}): StateWater {
  const { tubes, capacity, colors } = generateTubes(seed, config);
  return { tubes, capacity, colors, moves: 0, status: isSolved(tubes) ? 'won' : 'playing' };
}

function dispatch(state: StateWater, command: CommandWater): StepResult<StateWater, EventWater> {
  if (state.status === 'won') return { state, events: [{ type: 'invalid' }] };
  if (!canPour(state.tubes, command.from, command.to, state.capacity)) {
    return { state, events: [{ type: 'invalid' }] };
  }
  const tubes = state.tubes.map((t) => t.slice());
  const { count, color } = pourInPlace(tubes, command.from, command.to, state.capacity);
  const won = isSolved(tubes);
  const status: StatusWater = won ? 'won' : 'playing';
  const events: EventWater[] = [{ type: 'pour', from: command.from, to: command.to, count, color }];
  if (won) events.push({ type: 'won' });
  return { state: { ...state, tubes, moves: state.moves + 1, status }, events };
}

function checksum(state: StateWater): string {
  return fnv1a(
    JSON.stringify({
      tubes: state.tubes.map((t) => t.join(',')),
      capacity: state.capacity,
      colors: state.colors,
      moves: state.moves,
      status: state.status,
    }),
  );
}

export const kernelWater: GameKernel<StateWater, CommandWater, EventWater, ConfigWater> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status === 'won',
  score: (state) => state.moves,
  checksum,
};