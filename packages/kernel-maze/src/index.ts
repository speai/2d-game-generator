// @games/kernel-maze — procedural perfect-maze traversal (0.15.0).
// Uses @games/board's deterministic maze generator and BFS shortest paths for
// movement, hint trails and the blitz timer. Pure state, fully replayable.
import { bfsPath, cloneGrid, generateMaze, inBounds, type Cell } from '@games/board';
import { Rng } from '@games/core';

export type MazeSize = 7 | 9 | 11;
export type MazeMode = 'classic' | 'blitz';
export type MazeStatus = 'playing' | 'won' | 'timeout';

export const MAZE_BLITZ_MS = 90_000;

export interface ConfigMaze {
  size?: number;
  mode?: MazeMode;
}

export interface NormalizedConfigMaze {
  size: MazeSize;
  mode: MazeMode;
}

export interface StateMaze {
  readonly size: MazeSize;
  readonly mode: MazeMode;
  readonly walls: number[][];
  readonly start: Cell;
  readonly goal: Cell;
  readonly pos: Cell;
  readonly visited: boolean[][];
  /** Shortest corridor-cell count from start to goal for this maze. */
  readonly pathLength: number;
  readonly moves: number;
  readonly hintsUsed: number;
  readonly hintPath: readonly Cell[];
  readonly elapsedMs: number;
  /** 0 = unlimited (classic); 90 000 ms for blitz. */
  readonly limitMs: number;
  readonly status: MazeStatus;
  readonly seed: number;
  readonly rngState: number;
}

export type MazeCommand =
  | { type: 'move'; dr: number; dc: number }
  | { type: 'hint' }
  | { type: 'tick'; ms: number };

export type MazeEvent =
  | { type: 'moved'; r: number; c: number; moves: number }
  | { type: 'hint'; pathLength: number }
  | { type: 'won'; moves: number; elapsedMs: number }
  | { type: 'timeout' };

export interface MazeStep {
  state: StateMaze;
  events: MazeEvent[];
}

const SIZES: readonly MazeSize[] = [7, 9, 11];

export function normalizeConfigMaze(raw?: { size?: unknown; mode?: unknown } | null): NormalizedConfigMaze {
  const n = Number(raw?.size);
  const size: MazeSize = (SIZES as readonly number[]).includes(n) ? (n as MazeSize) : 9;
  const mode: MazeMode = raw?.mode === 'blitz' ? 'blitz' : 'classic';
  return { size, mode };
}

export function mazeSizeOf(state: Pick<StateMaze, 'walls'>): { rows: number; cols: number } {
  return { rows: state.walls.length, cols: state.walls[0]?.length ?? 0 };
}

export function mazeOpen(walls: readonly (readonly number[])[], r: number, c: number): boolean {
  return inBounds(walls, r, c) && walls[r]![c] === 0;
}

export function createStateMaze(seed: number, raw?: { size?: unknown; mode?: unknown } | null): StateMaze {
  const config = normalizeConfigMaze(raw);
  const rng = new Rng(seed);
  const maze = generateMaze(config.size, config.size, () => rng.next());
  const visited = cloneGrid(maze.walls).map((row) => row.map(() => false));
  visited[maze.start.r]![maze.start.c] = true;
  const shortest = bfsPath(maze, maze.start, maze.goal, (r, c) => maze.walls[r]![c] === 0);
  return {
    size: config.size,
    mode: config.mode,
    walls: maze.walls,
    start: maze.start,
    goal: maze.goal,
    pos: { ...maze.start },
    visited,
    pathLength: shortest?.length ?? 0,
    moves: 0,
    hintsUsed: 0,
    hintPath: [],
    elapsedMs: 0,
    limitMs: config.mode === 'blitz' ? MAZE_BLITZ_MS : 0,
    status: 'playing',
    seed: seed >>> 0,
    rngState: rng.state,
  };
}

export function mazeTimeLeftMs(state: Pick<StateMaze, 'limitMs' | 'elapsedMs'>): number {
  if (state.limitMs <= 0) return 0;
  return Math.max(0, state.limitMs - state.elapsedMs);
}

/** Score rewards efficiency: fewer moves, no hints, and speed in blitz mode. */
export function mazeScore(state: Pick<StateMaze, 'moves' | 'hintsUsed' | 'pathLength' | 'elapsedMs' | 'limitMs' | 'status'>): number {
  if (state.status === 'timeout') return 0;
  const base = 1000 + state.pathLength * 10;
  const movePenalty = state.moves * 6;
  const hintPenalty = state.hintsUsed * 150;
  const timePenalty = state.limitMs > 0 ? Math.floor(state.elapsedMs / 1000) * 5 : 0;
  return Math.max(0, base - movePenalty - hintPenalty - timePenalty);
}

export function dispatchMaze(state: StateMaze, command: MazeCommand): MazeStep {
  if (command.type === 'tick') {
    if (state.status !== 'playing' || state.limitMs <= 0) return { state, events: [] };
    if (!Number.isFinite(command.ms) || command.ms <= 0) return { state, events: [] };
    const elapsedMs = Math.min(state.limitMs, state.elapsedMs + command.ms);
    const timeout = elapsedMs >= state.limitMs;
    return {
      state: { ...state, elapsedMs, status: timeout ? 'timeout' : state.status },
      events: timeout ? [{ type: 'timeout' }] : [],
    };
  }

  if (state.status !== 'playing') return { state, events: [] };

  if (command.type === 'hint') {
    const path = bfsPath(mazeSizeOf(state), state.pos, state.goal, (r, c) => state.walls[r]![c] === 0);
    if (!path || path.length <= 1) return { state, events: [] };
    return {
      state: { ...state, hintPath: path, hintsUsed: state.hintsUsed + 1 },
      events: [{ type: 'hint', pathLength: path.length }],
    };
  }

  if (command.type !== 'move') return { state, events: [] };
  const { dr, dc } = command;
  if (!Number.isInteger(dr) || !Number.isInteger(dc) || Math.abs(dr) + Math.abs(dc) !== 1) {
    return { state, events: [] };
  }
  const nr = state.pos.r + dr;
  const nc = state.pos.c + dc;
  if (!mazeOpen(state.walls, nr, nc)) return { state, events: [] };

  const moves = state.moves + 1;
  const visited = cloneGrid(state.visited);
  visited[nr]![nc] = true;
  const pos = { r: nr, c: nc };
  const won = nr === state.goal.r && nc === state.goal.c;
  const events: MazeEvent[] = [{ type: 'moved', r: nr, c: nc, moves }];
  if (won) events.push({ type: 'won', moves, elapsedMs: state.elapsedMs });
  return {
    state: {
      ...state,
      pos,
      visited,
      moves,
      hintPath: [],
      status: won ? 'won' : 'playing',
    },
    events,
  };
}