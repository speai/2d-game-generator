// @games/board — zero-dependency grid / board / turn-based foundation (0.15.0).
// Shared by every board-style template: grid geometry, BFS shortest paths,
// procedural perfect mazes and an iterative-deepening alpha-beta search.

export interface Cell {
  r: number;
  c: number;
}

export interface Size {
  rows: number;
  cols: number;
}

/** Two-player side index: 0 = first player (black / human), 1 = second (white / AI). */
export type Side = 0 | 1;

export const DIRS4: readonly Cell[] = [
  { r: -1, c: 0 },
  { r: 0, c: 1 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
];

export const DIRS8: readonly Cell[] = [
  { r: -1, c: -1 },
  { r: -1, c: 0 },
  { r: -1, c: 1 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
  { r: 1, c: -1 },
  { r: 1, c: 0 },
  { r: 1, c: 1 },
];

export function opponent(side: Side): Side {
  return side === 0 ? 1 : 0;
}

/** Allocate a rows×cols grid; `make` is called once per cell. */
export function createGrid<T>(rows: number, cols: number, make: (r: number, c: number) => T): T[][] {
  const h = Math.max(0, Math.floor(rows));
  const w = Math.max(0, Math.floor(cols));
  const out: T[][] = [];
  for (let r = 0; r < h; r++) {
    const row: T[] = [];
    for (let c = 0; c < w; c++) row.push(make(r, c));
    out.push(row);
  }
  return out;
}

export function cloneGrid<T>(grid: readonly (readonly T[])[]): T[][] {
  return grid.map((row) => row.slice());
}

function sizeOf(board: Size | readonly (readonly unknown[])[]): Size {
  if (Array.isArray(board)) {
    const rows = board.length;
    const cols = rows > 0 ? (board[0] as readonly unknown[]).length : 0;
    return { rows, cols };
  }
  return board as Size;
}

export function inBounds(board: Size | readonly (readonly unknown[])[], r: number, c: number): boolean {
  const { rows, cols } = sizeOf(board);
  return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 && r < rows && c < cols;
}

export function neighbors4(board: Size | readonly (readonly unknown[])[], r: number, c: number): Cell[] {
  const out: Cell[] = [];
  for (const d of DIRS4) {
    const nr = r + d.r;
    const nc = c + d.c;
    if (inBounds(board, nr, nc)) out.push({ r: nr, c: nc });
  }
  return out;
}

export function neighbors8(board: Size | readonly (readonly unknown[])[], r: number, c: number): Cell[] {
  const out: Cell[] = [];
  for (const d of DIRS8) {
    const nr = r + d.r;
    const nc = c + d.c;
    if (inBounds(board, nr, nc)) out.push({ r: nr, c: nc });
  }
  return out;
}

/**
 * Breadth-first shortest path on a 4-neighbour grid. `passable` decides which
 * cells may be entered (start and goal must both be passable). Returns the
 * inclusive path or null when unreachable.
 */
export function bfsPath(
  board: Size | readonly (readonly unknown[])[],
  start: Cell,
  goal: Cell,
  passable: (r: number, c: number) => boolean,
): Cell[] | null {
  const { rows, cols } = sizeOf(board);
  if (!inBounds(board, start.r, start.c) || !inBounds(board, goal.r, goal.c)) return null;
  if (!passable(start.r, start.c) || !passable(goal.r, goal.c)) return null;
  if (start.r === goal.r && start.c === goal.c) return [{ r: start.r, c: start.c }];

  const prev = createGrid<Cell | null>(rows, cols, () => null);
  const seen = createGrid<boolean>(rows, cols, () => false);
  const queue: Cell[] = [{ r: start.r, c: start.c }];
  seen[start.r]![start.c] = true;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    for (const d of DIRS4) {
      const nr = cur.r + d.r;
      const nc = cur.c + d.c;
      if (!inBounds(board, nr, nc) || seen[nr]![nc] || !passable(nr, nc)) continue;
      seen[nr]![nc] = true;
      prev[nr]![nc] = cur;
      if (nr === goal.r && nc === goal.c) {
        const path: Cell[] = [];
        let at: Cell | null = { r: nr, c: nc };
        while (at) {
          path.push(at);
          if (at.r === start.r && at.c === start.c) break;
          at = prev[at.r]![at.c] ?? null;
        }
        return path.reverse();
      }
      queue.push({ r: nr, c: nc });
    }
  }
  return null;
}

/**
 * BFS distance field from `start` over passable cells. Unreachable cells keep
 * -1; the start cell is 0.
 */
export function bfsDistances(
  board: Size | readonly (readonly unknown[])[],
  start: Cell,
  passable: (r: number, c: number) => boolean,
): number[][] {
  const { rows, cols } = sizeOf(board);
  const dist = createGrid<number>(rows, cols, () => -1);
  if (!inBounds(board, start.r, start.c) || !passable(start.r, start.c)) return dist;
  const queue: Cell[] = [{ r: start.r, c: start.c }];
  dist[start.r]![start.c] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    const base = dist[cur.r]![cur.c]!;
    for (const d of DIRS4) {
      const nr = cur.r + d.r;
      const nc = cur.c + d.c;
      if (!inBounds(board, nr, nc) || dist[nr]![nc] !== -1 || !passable(nr, nc)) continue;
      dist[nr]![nc] = base + 1;
      queue.push({ r: nr, c: nc });
    }
  }
  return dist;
}

export interface Maze {
  /** Total wall/floor grid rows (= logicalRows × 2 + 1). */
  rows: number;
  /** Total wall/floor grid cols (= logicalCols × 2 + 1). */
  cols: number;
  /** 1 = wall, 0 = corridor. */
  walls: number[][];
  start: Cell;
  goal: Cell;
}

/**
 * Deterministic perfect maze (recursive backtracker) over a logical cells
 * grid. `rand` must return a number in [0, 1). The resulting wall grid is
 * (rows×2+1) × (cols×2+1), bordered by walls, with exactly one route between
 * every pair of corridor cells.
 */
export function generateMaze(cols: number, rows: number, rand: () => number): Maze {
  const cN = Math.max(1, Math.floor(cols));
  const rN = Math.max(1, Math.floor(rows));
  const outRows = rN * 2 + 1;
  const outCols = cN * 2 + 1;
  const walls = createGrid<number>(outRows, outCols, () => 1);
  const visited = createGrid<boolean>(rN, cN, () => false);
  const pick = (n: number): number => Math.min(n - 1, Math.max(0, Math.floor(rand() * n)));

  const stack: Cell[] = [{ r: 0, c: 0 }];
  visited[0]![0] = true;
  walls[1]![1] = 0;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const options: Cell[] = [];
    for (const d of DIRS4) {
      const nr = cur.r + d.r;
      const nc = cur.c + d.c;
      if (nr >= 0 && nc >= 0 && nr < rN && nc < cN && !visited[nr]![nc]) options.push({ r: nr, c: nc });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[pick(options.length)]!;
    visited[next.r]![next.c] = true;
    walls[next.r * 2 + 1]![next.c * 2 + 1] = 0;
    walls[cur.r + next.r + 1]![cur.c + next.c + 1] = 0;
    stack.push(next);
  }

  return {
    rows: outRows,
    cols: outCols,
    walls,
    start: { r: 1, c: 1 },
    goal: { r: outRows - 2, c: outCols - 2 },
  };
}

export interface SearchOptions<S, M> {
  state: S;
  /** Legal moves for the side to move in `state`. */
  moves: (state: S) => readonly M[];
  /** Apply a move; the returned state is for the opposing side to move. */
  apply: (state: S, move: M) => S;
  /** Static score from the perspective of the side to move in `state`. */
  evaluate: (state: S) => number;
  /** Maximum look-ahead plies (>= 1). */
  depth: number;
  /** Total node budget across iterative deepening; defaults to 60000. */
  nodeBudget?: number;
  /** Optional move ordering (best first); applied at every node. */
  order?: (state: S, moves: readonly M[]) => readonly M[];
}

export interface SearchResult<M> {
  move: M | null;
  score: number;
  nodes: number;
  /** Deepest fully completed iteration (0 when aborted before depth 1). */
  depth: number;
  complete: boolean;
}

/**
 * Negamax with alpha-beta pruning and iterative deepening. Deterministic:
 * equal-scoring moves keep the first one produced by `order` (or `moves`).
 * On exhausting `nodeBudget`, returns the best move from the last completed
 * iteration; if even depth 1 cannot complete, falls back to the first move
 * without searching and reports `complete: false`.
 */
export function searchBestMove<S, M>(opts: SearchOptions<S, M>): SearchResult<M> {
  const { state, moves, apply, evaluate } = opts;
  const maxDepth = Math.max(1, Math.floor(opts.depth));
  const budget = Math.max(64, Math.floor(opts.nodeBudget ?? 60000));
  const orderMoves = (s: S, list: readonly M[]): readonly M[] => (opts.order ? opts.order(s, list) : list);

  const rootMoves = orderMoves(state, moves(state));
  if (rootMoves.length === 0) {
    return { move: null, score: evaluate(state), nodes: 0, depth: 0, complete: true };
  }

  let totalNodes = 0;
  let aborted = false;

  const tick = (): boolean => {
    totalNodes += 1;
    if (totalNodes > budget) aborted = true;
    return !aborted;
  };

  const negamax = (s: S, depth: number, alpha: number, beta: number): number => {
    if (!tick()) return 0;
    if (depth <= 0) return evaluate(s);
    const raw = moves(s);
    if (raw.length === 0) return evaluate(s);
    const list = orderMoves(s, raw);
    let best = -Infinity;
    let a = alpha;
    for (const m of list) {
      const value = -negamax(apply(s, m), depth - 1, -beta, -a);
      if (aborted) return 0;
      if (value > best) best = value;
      if (best > a) a = best;
      if (a >= beta) break;
    }
    return best;
  };

  let result: SearchResult<M> | null = null;
  for (let depth = 1; depth <= maxDepth; depth++) {
    aborted = false;
    let alpha = -Infinity;
    let bestMove: M | null = null;
    let bestScore = -Infinity;
    for (const m of rootMoves) {
      const value = -negamax(apply(state, m), depth - 1, -Infinity, -alpha);
      if (aborted) break;
      if (value > bestScore) {
        bestScore = value;
        bestMove = m;
      }
      if (bestScore > alpha) alpha = bestScore;
    }
    if (aborted) break;
    result = { move: bestMove, score: bestScore, nodes: totalNodes, depth, complete: depth === maxDepth };
  }

  if (result) return result;
  const fallback = rootMoves[0]!;
  return {
    move: fallback,
    score: -evaluate(apply(state, fallback)),
    nodes: totalNodes,
    depth: 0,
    complete: false,
  };
}