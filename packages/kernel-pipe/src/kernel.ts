import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import { PIPE_E, PIPE_N, PIPE_S, PIPE_W, type CommandPipe, type ConfigPipe, type EventPipe, type PipeSize, type StatePipe } from './types';

export const KERNEL_ID = 'grid-pipe';
export const KERNEL_VERSION = '1.0.0';

export const PIPE_SIZES: readonly PipeSize[] = [4, 5, 6];

export function normalizeConfigPipe(config: ConfigPipe | undefined): PipeSize {
  const n = Number(config?.size);
  return n === 4 || n === 5 || n === 6 ? n : 4;
}

/** Rotate a 4-bit pipe mask 90° clockwise (N→E→S→W→N). */
export function rotateMaskClockwise(mask: number): number {
  return ((mask << 1) & 0xf) | ((mask >> 3) & 0x1);
}

export function rotateMaskCounterClockwise(mask: number): number {
  return ((mask >> 1) & 0x7) | ((mask & 0x1) << 3);
}

const OPPOSITE: Record<number, number> = {
  [PIPE_N]: PIPE_S,
  [PIPE_E]: PIPE_W,
  [PIPE_S]: PIPE_N,
  [PIPE_W]: PIPE_E,
};

const DELTA: ReadonlyArray<{ bit: number; dx: number; dy: number }> = [
  { bit: PIPE_N, dx: 0, dy: -1 },
  { bit: PIPE_E, dx: 1, dy: 0 },
  { bit: PIPE_S, dx: 0, dy: 1 },
  { bit: PIPE_W, dx: -1, dy: 0 },
];

/**
 * Builds a random spanning tree over the whole grid and returns the mask of each
 * cell in its solved orientation. Every cell has at least one opening, and the
 * solved board connects every cell — so every scrambled board has a solution.
 */
export function generateSolvedMasks(seed: number, size: PipeSize): number[] {
  const rng = new Rng(seed);
  const total = size * size;
  const masks = new Array<number>(total).fill(0);
  const visited = new Array<boolean>(total).fill(false);
  const stack: number[] = [0];
  visited[0] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1] as number;
    const cx = cur % size;
    const cy = Math.floor(cur / size);
    const candidates: Array<{ index: number; bit: number; back: number }> = [];
    for (const { bit, dx, dy } of DELTA) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const ni = ny * size + nx;
      if (visited[ni]) continue;
      candidates.push({ index: ni, bit, back: OPPOSITE[bit] as number });
    }
    if (candidates.length === 0) {
      stack.pop();
      continue;
    }
    const pick = rng.pick(candidates);
    masks[cur] = (masks[cur] as number) | pick.bit;
    masks[pick.index] = (masks[pick.index] as number) | pick.back;
    visited[pick.index] = true;
    stack.push(pick.index);
  }
  return masks;
}

/** Cells reachable from the source (`start`) by matching pipe openings. */
export function flowCells(tiles: readonly number[], size: number, start = 0): number[] {
  const total = size * size;
  const seen = new Array<boolean>(total).fill(false);
  const out: number[] = [];
  if (tiles.length !== total) return out;
  const queue: number[] = [start];
  seen[start] = true;
  while (queue.length > 0) {
    const cur = queue.shift() as number;
    out.push(cur);
    const mask = tiles[cur] as number;
    const cx = cur % size;
    const cy = Math.floor(cur / size);
    for (const { bit, dx, dy } of DELTA) {
      if ((mask & bit) === 0) continue;
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const ni = ny * size + nx;
      if (seen[ni]) continue;
      if (((tiles[ni] as number) & (OPPOSITE[bit] as number)) === 0) continue;
      seen[ni] = true;
      queue.push(ni);
    }
  }
  return out;
}

export function isPipeConnected(tiles: readonly number[], size: number): boolean {
  const goal = size * size - 1;
  return flowCells(tiles, size, 0).includes(goal);
}

function createInitialState(seed: number, config: ConfigPipe = {}): StatePipe {
  const size = normalizeConfigPipe(config);
  const rng = new Rng(seed);
  const solved = generateSolvedMasks(rng.state, size);
  // Scramble every tile with an independent 0–3 quarter-turn (crosses are invariant).
  const tiles = solved.map((mask) => {
    let turns = rng.int(0, 4);
    let m = mask;
    while (turns-- > 0) m = rotateMaskClockwise(m);
    return m;
  });
  return {
    size,
    tiles,
    moves: 0,
    start: 0,
    goal: size * size - 1,
    status: isPipeConnected(tiles, size) ? 'won' : 'playing',
  };
}

function dispatch(state: StatePipe, cmd: CommandPipe): StepResult<StatePipe, EventPipe> {
  if (cmd.type === 'reset') {
    if (cmd.tiles.length !== state.tiles.length) return { state, events: [{ type: 'invalid' }] };
    return {
      state: {
        ...state,
        tiles: cmd.tiles.slice(),
        moves: 0,
        status: isPipeConnected(cmd.tiles, state.size) ? 'won' : 'playing',
      },
      events: [],
    };
  }
  if (cmd.type !== 'rotate') return { state, events: [{ type: 'invalid' }] };
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const { index } = cmd;
  if (!Number.isInteger(index) || index < 0 || index >= state.tiles.length) return { state, events: [{ type: 'invalid' }] };

  const rotated = cmd.dir === -1 ? rotateMaskCounterClockwise(state.tiles[index] as number) : rotateMaskClockwise(state.tiles[index] as number);
  const tiles = state.tiles.slice();
  tiles[index] = rotated;
  const won = isPipeConnected(tiles, state.size);
  const next: StatePipe = {
    ...state,
    tiles,
    moves: state.moves + 1,
    status: won ? 'won' : 'playing',
  };
  const events: EventPipe[] = [{ type: 'rotate', index, mask: rotated }];
  if (won) events.push({ type: 'win', moves: next.moves });
  return { state: next, events };
}

export const kernelPipe: Omit<GameKernel<StatePipe, CommandPipe, EventPipe, ConfigPipe>, 'createInitialState'> & {
  createInitialState: (seed: number, config?: ConfigPipe) => StatePipe;
  normalizeConfig: typeof normalizeConfigPipe;
} = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state: StatePipe) => state.status === 'won',
  score: (state: StatePipe) => state.moves,
  checksum: (state: StatePipe) => fnv1a(JSON.stringify(state)),
  normalizeConfig: normalizeConfigPipe,
};