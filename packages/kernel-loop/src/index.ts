/**
 * @games/kernel-loop — 数字搭桥（Hashi 风格数字连线）
 *
 * 棋盘上散布数字岛，岛与岛之间按同行/同列无阻挡关系搭 0~2 座桥：
 * 每座岛桥数恰好等于数字、桥不能交叉、所有岛通过桥连成一片即过关。
 * 内置 12 道经唯一解校验的原创小盘面（6/7 棋盘 × 3 难度 × 2 关）。
 */
import { orthoSegmentsCross, type OrthoPos } from '@games/space';

export type LoopSize = 6 | 7;
export type LoopDifficulty = 'easy' | 'normal' | 'hard';

export interface LoopConfig {
  size: LoopSize;
  difficulty: LoopDifficulty;
}

/** 紧凑盘面数据：[r, c, need]；bridges：[islandA, islandB, count]。 */
export interface LoopPuzzle {
  size: LoopSize;
  islands: [number, number, number][];
  bridges: [number, number, number][];
}

export interface LoopIsland {
  r: number;
  c: number;
  need: number;
}

export interface LoopEdge {
  a: number;
  b: number;
  count: 0 | 1 | 2;
  solution: 0 | 1 | 2;
  orientation: 'h' | 'v';
}

export interface StateLoop {
  seed: number;
  size: LoopSize;
  difficulty: LoopDifficulty;
  puzzleIndex: number;
  islands: LoopIsland[];
  edges: LoopEdge[];
  selected: number | null;
  islandsCount: number;
  bridgesTotal: number;
  bridgesPlaced: number;
  remaining: number;
  satisfied: number;
  linkedIslands: number;
  hints: number;
  score: number;
  status: 'playing' | 'done';
  lastEvent: string;
  lastEdge: number;
  lastCount: number;
  lastVia: 'tap' | 'hint' | null;
}

export type LoopAction =
  | { type: 'select'; island: number }
  | { type: 'hint' }
  | { type: 'reset' }
  | { type: 'new' };

export interface LoopResult {
  state: StateLoop;
  events: string[];
}

const PUZZLE_BANK: Record<string, LoopPuzzle[]> = {
  '6:easy': [
    { size: 6, islands: [[0, 1, 1], [0, 5, 2], [3, 2, 1], [4, 2, 2], [4, 3, 2], [4, 5, 2]], bridges: [[0, 1, 1], [1, 5, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1]] },
    { size: 6, islands: [[0, 1, 1], [0, 3, 3], [0, 4, 3], [4, 2, 1], [4, 4, 4], [4, 5, 2]], bridges: [[0, 1, 1], [1, 2, 2], [2, 4, 1], [3, 4, 1], [4, 5, 2]] },
  ],
  '6:normal': [
    { size: 6, islands: [[1, 0, 3], [1, 4, 3], [2, 0, 2], [2, 2, 1], [3, 3, 2], [4, 3, 3], [4, 4, 2]], bridges: [[0, 1, 2], [0, 2, 1], [1, 6, 1], [2, 3, 1], [4, 5, 2], [5, 6, 1]] },
    { size: 6, islands: [[2, 5, 1], [3, 1, 1], [4, 1, 3], [4, 4, 2], [5, 1, 1], [5, 4, 3], [5, 5, 3]], bridges: [[0, 6, 1], [1, 2, 1], [2, 3, 1], [2, 4, 1], [3, 5, 1], [5, 6, 2]] },
  ],
  '6:hard': [
    { size: 6, islands: [[0, 5, 1], [1, 0, 1], [2, 3, 2], [2, 5, 3], [4, 0, 2], [4, 3, 3], [4, 4, 1], [5, 5, 1]], bridges: [[0, 3, 1], [1, 4, 1], [2, 3, 1], [2, 5, 1], [3, 7, 1], [4, 5, 1], [5, 6, 1]] },
    { size: 6, islands: [[0, 0, 2], [0, 1, 2], [2, 1, 2], [3, 1, 2], [4, 0, 3], [5, 0, 3], [5, 1, 3], [5, 5, 1]], bridges: [[0, 1, 1], [0, 4, 1], [1, 2, 1], [2, 3, 1], [3, 6, 1], [4, 5, 2], [5, 6, 1], [6, 7, 1]] },
  ],
  '7:easy': [
    { size: 7, islands: [[0, 1, 4], [0, 2, 3], [3, 0, 2], [3, 1, 4], [3, 2, 2], [4, 0, 1]], bridges: [[0, 1, 2], [0, 3, 2], [1, 4, 1], [2, 3, 1], [2, 5, 1], [3, 4, 1]] },
    { size: 7, islands: [[0, 1, 3], [0, 4, 3], [1, 1, 1], [2, 3, 1], [2, 4, 4], [6, 4, 2]], bridges: [[0, 1, 2], [0, 2, 1], [1, 4, 1], [3, 4, 1], [4, 5, 2]] },
  ],
  '7:normal': [
    { size: 7, islands: [[0, 5, 3], [0, 6, 1], [2, 2, 2], [4, 2, 4], [4, 5, 3], [6, 2, 2], [6, 3, 1]], bridges: [[0, 1, 1], [0, 4, 2], [2, 3, 2], [3, 4, 1], [3, 5, 1], [5, 6, 1]] },
    { size: 7, islands: [[0, 4, 2], [0, 5, 3], [1, 1, 1], [4, 1, 2], [5, 5, 2], [6, 1, 2], [6, 4, 2]], bridges: [[0, 1, 1], [0, 6, 1], [1, 4, 2], [2, 3, 1], [3, 5, 1], [5, 6, 1]] },
  ],
  '7:hard': [
    { size: 7, islands: [[0, 3, 1], [2, 3, 2], [3, 2, 1], [5, 2, 3], [5, 3, 4], [5, 5, 1], [6, 2, 2], [6, 3, 2]], bridges: [[0, 1, 1], [1, 4, 1], [2, 3, 1], [3, 4, 1], [3, 6, 1], [4, 5, 1], [4, 7, 1], [6, 7, 1]] },
    { size: 7, islands: [[0, 4, 1], [2, 0, 1], [2, 4, 3], [2, 6, 2], [4, 6, 2], [5, 6, 3], [6, 5, 1], [6, 6, 3]], bridges: [[0, 2, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 7, 2], [6, 7, 1]] },
  ],
};

export const LOOP_PUZZLE_COUNTS: Record<string, number> = Object.fromEntries(
  Object.entries(PUZZLE_BANK).map(([k, v]) => [k, v.length]),
);

export function normalizeConfigLoop(input?: Partial<Record<string, unknown>>): LoopConfig {
  const sizeRaw = Number(input?.size);
  const size: LoopSize = sizeRaw === 7 ? 7 : 6;
  const diffRaw = String(input?.difficulty ?? '');
  const difficulty: LoopDifficulty = diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'normal';
  return { size, difficulty };
}

/** 返回某配置下可用的原创盘面副本（供测试/图鉴使用）。 */
export function loopPuzzlesFor(size: LoopSize, difficulty: LoopDifficulty): LoopPuzzle[] {
  return (PUZZLE_BANK[`${size}:${difficulty}`] ?? []).map((p) => ({
    size: p.size,
    islands: p.islands.map((x) => [x[0], x[1], x[2]] as [number, number, number]),
    bridges: p.bridges.map((x) => [x[0], x[1], x[2]] as [number, number, number]),
  }));
}

function coords(islands: LoopIsland[], i: number): OrthoPos {
  const it = islands[i];
  return { r: it.r, c: it.c };
}

function edgeBlockedByIsland(islands: LoopIsland[], i: number, j: number): boolean {
  const a = islands[i];
  const b = islands[j];
  if (a.r === b.r) {
    const min = Math.min(a.c, b.c);
    const max = Math.max(a.c, b.c);
    return islands.some((p, k) => k !== i && k !== j && p.r === a.r && p.c > min && p.c < max);
  }
  if (a.c === b.c) {
    const min = Math.min(a.r, b.r);
    const max = Math.max(a.r, b.r);
    return islands.some((p, k) => k !== i && k !== j && p.c === a.c && p.r > min && p.r < max);
  }
  return false;
}

export function loopEdgesCross(islands: LoopIsland[], e1: { a: number; b: number }, e2: { a: number; b: number }): boolean {
  return orthoSegmentsCross(coords(islands, e1.a), coords(islands, e1.b), coords(islands, e2.a), coords(islands, e2.b));
}

export function loopDegree(state: StateLoop, island: number): number {
  let sum = 0;
  for (const e of state.edges) {
    if (e.a === island || e.b === island) sum += e.count;
  }
  return sum;
}

/** 从 0 号岛出发经正桥可达的岛数；0 表示未连接。 */
export function loopLinkedCount(state: StateLoop): number {
  if (!state.islands.length) return 0;
  const n = state.islands.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const e of state.edges) {
    if (e.count > 0) {
      adj[e.a].push(e.b);
      adj[e.b].push(e.a);
    }
  }
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) {
    const v = stack.pop() as number;
    for (const w of adj[v]) {
      if (!seen.has(w)) {
        seen.add(w);
        stack.push(w);
      }
    }
  }
  return seen.size;
}

function isSolved(state: StateLoop): boolean {
  for (let i = 0; i < state.islands.length; i++) {
    if (loopDegree(state, i) !== state.islands[i].need) return false;
  }
  return loopLinkedCount(state) === state.islands.length;
}

function refresh(state: StateLoop): StateLoop {
  const n = state.islands.length;
  let bridgesPlaced = 0;
  for (const e of state.edges) bridgesPlaced += e.count;
  let needTotal = 0;
  for (const it of state.islands) needTotal += it.need;
  let satisfied = 0;
  for (let i = 0; i < n; i++) if (loopDegree(state, i) === state.islands[i].need) satisfied++;
  return {
    ...state,
    islandsCount: n,
    bridgesTotal: needTotal / 2,
    bridgesPlaced,
    remaining: needTotal / 2 - bridgesPlaced,
    satisfied,
    linkedIslands: loopLinkedCount(state),
  };
}

/** 由盘面构造状态（同时供单测注入自定义盘面）。 */
export function loopStateFromPuzzle(puzzle: LoopPuzzle, seed = 1, puzzleIndex = 0): StateLoop {
  const islands: LoopIsland[] = puzzle.islands.map(([r, c, need]) => ({ r, c, need }));
  const edges: LoopEdge[] = [];
  const solutionByPair = new Map<string, number>();
  for (const [a, b, count] of puzzle.bridges) {
    solutionByPair.set(a < b ? `${a}-${b}` : `${b}-${a}`, count);
  }
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (islands[i].r !== islands[j].r && islands[i].c !== islands[j].c) continue;
      if (edgeBlockedByIsland(islands, i, j)) continue;
      const solution = (solutionByPair.get(`${i}-${j}`) ?? 0) as 0 | 1 | 2;
      edges.push({
        a: i,
        b: j,
        count: 0,
        solution,
        orientation: islands[i].r === islands[j].r ? 'h' : 'v',
      });
    }
  }
  const state: StateLoop = {
    seed,
    size: puzzle.size,
    difficulty: 'normal',
    puzzleIndex,
    islands,
    edges,
    selected: null,
    islandsCount: islands.length,
    bridgesTotal: 0,
    bridgesPlaced: 0,
    remaining: 0,
    satisfied: 0,
    linkedIslands: 0,
    hints: 0,
    score: 0,
    status: 'playing',
    lastEvent: 'start',
    lastEdge: -1,
    lastCount: 0,
    lastVia: null,
  };
  return refresh(state);
}

export function createStateLoop(seed: number, config?: Partial<LoopConfig>): StateLoop {
  const cfg = normalizeConfigLoop(config);
  const bank = PUZZLE_BANK[`${cfg.size}:${cfg.difficulty}`] ?? PUZZLE_BANK['6:normal'];
  const s = Math.abs(Math.floor(seed)) || 1;
  const idx = s % bank.length;
  const state = loopStateFromPuzzle(bank[idx], s, idx);
  return { ...state, size: cfg.size, difficulty: cfg.difficulty };
}

export function loopConfig(state: StateLoop): LoopConfig {
  return { size: state.size, difficulty: state.difficulty };
}

function blocked(state: StateLoop): LoopResult {
  return { state: { ...state, lastEvent: 'blocked', lastVia: null }, events: ['blocked'] };
}

function afterChange(state: StateLoop, via: 'tap' | 'hint', event: string, edgeIndex: number, count: number, events: string[]): LoopResult {
  const next = refresh({
    ...state,
    selected: null,
    lastEdge: edgeIndex,
    lastCount: count,
    lastEvent: event,
    lastVia: via,
  });
  if (isSolved(next)) {
    const score = Math.max(200, 1000 - next.hints * 100);
    return {
      state: { ...next, status: 'done', score, lastEvent: 'win', lastVia: via },
      events: [...events, 'win'],
    };
  }
  return { state: next, events };
}

export function countLoopSolutions(puzzle: LoopPuzzle, limit = 2): number {
  const state = loopStateFromPuzzle(puzzle);
  const { islands, edges } = state;
  const n = islands.length;
  const assigned = new Array<number>(edges.length).fill(0);
  const deg = new Array<number>(n).fill(0);
  const crossingOf = (idx: number): number[] =>
    edges.map((e, j) => (j !== idx && loopEdgesCross(islands, edges[idx], e) ? 1 : 0));
  const crossRow = edges.map((_, idx) => crossingOf(idx));
  let solutions = 0;
  function connected(): boolean {
    const adj: number[][] = Array.from({ length: n }, () => []);
    edges.forEach((e, i) => {
      if (assigned[i] > 0) {
        adj[e.a].push(e.b);
        adj[e.b].push(e.a);
      }
    });
    const seen = new Set<number>([0]);
    const stack = [0];
    while (stack.length) {
      const v = stack.pop() as number;
      for (const w of adj[v]) if (!seen.has(w)) { seen.add(w); stack.push(w); }
    }
    return seen.size === n;
  }
  function dfs(depth: number): void {
    if (solutions >= limit) return;
    if (depth === edges.length) {
      for (let i = 0; i < n; i++) if (deg[i] !== islands[i].need) return;
      if (connected()) solutions++;
      return;
    }
    const e = edges[depth];
    const max = Math.min(2, islands[e.a].need - deg[e.a], islands[e.b].need - deg[e.b]);
    for (let c = 0; c <= max; c++) {
      if (c > 0) {
        let conflict = false;
        for (let j = 0; j < edges.length; j++) {
          if (crossRow[depth][j] && assigned[j] > 0) { conflict = true; break; }
        }
        if (conflict) continue;
      }
      assigned[depth] = c;
      deg[e.a] += c;
      deg[e.b] += c;
      dfs(depth + 1);
      deg[e.a] -= c;
      deg[e.b] -= c;
      assigned[depth] = 0;
      if (solutions >= limit) return;
    }
  }
  dfs(0);
  return solutions;
}

export function dispatchLoop(state: StateLoop, action: LoopAction): LoopResult {
  if (action.type === 'reset') {
    return { state: createStateLoop(state.seed, loopConfig(state)), events: ['reset'] };
  }
  if (action.type === 'new') {
    return { state: createStateLoop(state.seed + 1, loopConfig(state)), events: ['new'] };
  }
  if (action.type === 'hint') {
    if (state.status !== 'playing') return blocked(state);
    const idx = state.edges.findIndex((e) => e.count !== e.solution);
    if (idx < 0) return blocked(state);
    const edge = state.edges[idx];
    const target = edge.solution;
    const edges = state.edges.slice();
    edges[idx] = { ...edge, count: target };
    const hints = state.hints + 1;
    return afterChange({ ...state, edges, hints }, 'hint', 'hint', idx, target, ['hint']);
  }
  if (action.type === 'select') {
    if (state.status !== 'playing') return blocked(state);
    const i = action.island;
    if (!Number.isInteger(i) || i < 0 || i >= state.islands.length) return blocked(state);
    if (state.selected === null) {
      return {
        state: { ...state, selected: i, lastEvent: 'select', lastEdge: -1, lastCount: 0, lastVia: null },
        events: ['select'],
      };
    }
    if (state.selected === i) {
      return {
        state: { ...state, selected: null, lastEvent: 'deselect', lastEdge: -1, lastCount: 0, lastVia: null },
        events: ['deselect'],
      };
    }
    const idx = state.edges.findIndex((e) => (e.a === state.selected && e.b === i) || (e.a === i && e.b === state.selected));
    if (idx < 0) {
      // 没有对齐关系则把选中态移到新岛
      return {
        state: { ...state, selected: i, lastEvent: 'select', lastEdge: -1, lastCount: 0, lastVia: null },
        events: ['select'],
      };
    }
    const edge = state.edges[idx];
    if (edge.count >= 2) {
      const edges = state.edges.slice();
      edges[idx] = { ...edge, count: 0 };
      return afterChange({ ...state, edges }, 'tap', 'remove', idx, 0, ['remove']);
    }
    // 加桥前检查不超需求且不产生交叉
    const degA = loopDegree(state, edge.a);
    const degB = loopDegree(state, edge.b);
    if (degA + 1 > state.islands[edge.a].need || degB + 1 > state.islands[edge.b].need) {
      return blocked(state);
    }
    for (let j = 0; j < state.edges.length; j++) {
      if (j === idx) continue;
      const other = state.edges[j];
      if (other.count > 0 && loopEdgesCross(state.islands, edge, other)) return blocked(state);
    }
    const edges = state.edges.slice();
    edges[idx] = { ...edge, count: (edge.count + 1) as 1 | 2 };
    const event = edge.count === 0 ? 'bridge' : 'double';
    return afterChange({ ...state, edges }, 'tap', event, idx, edge.count + 1, [event]);
  }
  return blocked(state);
}

/** 某座岛所有可加桥的候选邻岛（静态对齐关系，不考虑次数/交叉限制），供 UI 提示可连目标。 */
export function loopCandidates(state: StateLoop, island: number): number[] {
  const out: number[] = [];
  for (const e of state.edges) {
    if (e.a === island) out.push(e.b);
    else if (e.b === island) out.push(e.a);
  }
  return out;
}