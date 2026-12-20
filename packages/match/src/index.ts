/**
 * @games/match — 网格匹配 / 合并 / 下落共用底座
 *
 * 仅负责纯函数与数据变换：不依赖 DOM、Canvas 或任何第三方库，
 * 供 grid-columns / grid-triple / grid-lines / merge-orders 等内核复用。
 * 约定：所有返回新网格的函数都不修改传入的网格（不可变风格）。
 */

export interface Pos {
  r: number;
  c: number;
}

export type Grid<T> = T[][];

export type SameFn<T> = (a: T, b: T) => boolean;

export interface Run {
  /** 连续格子（从起点到终点） */
  cells: Pos[];
  dr: number;
  dc: number;
  length: number;
}

export interface GravityResult<T> {
  grid: Grid<T>;
  /** 发生位移的格子数量 */
  moved: number;
}

export interface RefillResult<T> extends GravityResult<T> {
  /** 本次新填入的格子位置 */
  spawned: Pos[];
}

export interface CollapseResult<T> extends GravityResult<T> {
  spawned: Pos[];
}

/** 创建一个 rows × cols 的新网格；fill 可为固定值或 (r,c) 工厂。 */
export function makeGrid<T>(rows: number, cols: number, fill: T | ((r: number, c: number) => T)): Grid<T> {
  const out: Grid<T> = [];
  for (let r = 0; r < rows; r++) {
    const row: T[] = [];
    for (let c = 0; c < cols; c++) {
      row.push(typeof fill === 'function' ? (fill as (r: number, c: number) => T)(r, c) : fill);
    }
    out.push(row);
  }
  return out;
}

/** 深拷贝网格（值为基本类型或不可变对象时足够）。 */
export function cloneGrid<T>(grid: readonly (readonly T[])[]): Grid<T> {
  return grid.map((row) => row.slice());
}

export function inGrid(rows: number, cols: number, r: number, c: number): boolean {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

/** 四邻接（上下左右）判断；同一格不算相邻。 */
export function areAdjacent(a: Pos, b: Pos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

/** 返回交换两格后的新网格；越界或同一格时返回原网格副本。 */
export function swapCells<T>(grid: readonly (readonly T[])[], a: Pos, b: Pos): Grid<T> {
  const out = cloneGrid(grid);
  if (!inGrid(out.length, out[0]?.length ?? 0, a.r, a.c) || !inGrid(out.length, out[0]?.length ?? 0, b.r, b.c)) {
    return out;
  }
  const tmp = out[a.r][a.c];
  out[a.r][a.c] = out[b.r][b.c];
  out[b.r][b.c] = tmp;
  return out;
}

/** 从 (r,c) 出发沿 (dr,dc) 双向取满足 same 的连续同值段（含自身）。 */
export function lineRun<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  r: number,
  c: number,
  same: SameFn<T>,
  dr: number,
  dc: number,
): Pos[] {
  if (!inGrid(rows, cols, r, c)) return [];
  const origin = grid[r][c];
  const back: Pos[] = [];
  let rr = r - dr;
  let cc = c - dc;
  while (inGrid(rows, cols, rr, cc) && same(grid[rr][cc], origin)) {
    back.push({ r: rr, c: cc });
    rr -= dr;
    cc -= dc;
  }
  back.reverse();
  const cells: Pos[] = [...back, { r, c }];
  rr = r + dr;
  cc = c + dc;
  while (inGrid(rows, cols, rr, cc) && same(grid[rr][cc], origin)) {
    cells.push({ r: rr, c: cc });
    rr += dr;
    cc += dc;
  }
  return cells;
}

export const RUN_DIRS: readonly { dr: number; dc: number }[] = [
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 1, dc: 1 },
  { dr: 1, dc: -1 },
];

/**
 * 找出网格中所有长度 >= minLen 的同值连续段。
 * 只沿 dirs 指定的“正向”扫描（从无前驱的起点开始），因此同一段只输出一次。
 */
export function findRuns<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  same: SameFn<T>,
  minLen = 3,
  dirs: readonly { dr: number; dc: number }[] = RUN_DIRS.slice(0, 2),
): Run[] {
  const runs: Run[] = [];
  for (const { dr, dc } of dirs) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pr = r - dr;
        const pc = c - dc;
        if (inGrid(rows, cols, pr, pc) && same(grid[pr][pc], grid[r][c])) continue;
        const cells: Pos[] = [];
        let rr = r;
        let cc = c;
        while (inGrid(rows, cols, rr, cc) && (rr === r && cc === c ? true : same(grid[rr][cc], grid[r][c]))) {
          cells.push({ r: rr, c: cc });
          rr += dr;
          cc += dc;
        }
        if (cells.length >= minLen) {
          runs.push({ cells, dr, dc, length: cells.length });
        }
      }
    }
  }
  return runs;
}

/** 格子去重（保留首次出现顺序）。 */
export function uniqueCells(cells: readonly Pos[]): Pos[] {
  const seen = new Set<string>();
  const out: Pos[] = [];
  for (const p of cells) {
    const key = `${p.r},${p.c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ r: p.r, c: p.c });
  }
  return out;
}

/** 四邻接连通块（含起点）。调用方需保证起点值与目标一致。 */
export function connectedGroup<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  start: Pos,
  same: SameFn<T>,
): Pos[] {
  if (!inGrid(rows, cols, start.r, start.c)) return [];
  const target = grid[start.r][start.c];
  const seen = new Set<number>([start.r * cols + start.c]);
  const queue: Pos[] = [{ r: start.r, c: start.c }];
  const out: Pos[] = [];
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length) {
    const cur = queue.shift() as Pos;
    out.push(cur);
    for (const [dr, dc] of steps) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (!inGrid(rows, cols, nr, nc)) continue;
      const key = nr * cols + nc;
      if (seen.has(key)) continue;
      if (!same(grid[nr][nc], target)) continue;
      seen.add(key);
      queue.push({ r: nr, c: nc });
    }
  }
  return out;
}

/** 找出所有大小 >= minSize 的四邻接连通块（按扫描顺序）。 */
export function findGroups<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  same: SameFn<T>,
  minSize = 3,
): Pos[][] {
  const seen = new Set<number>();
  const groups: Pos[][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const key = r * cols + c;
      if (seen.has(key)) continue;
      const group = connectedGroup(grid, rows, cols, { r, c }, same);
      for (const p of group) seen.add(p.r * cols + p.c);
      if (group.length >= minSize) groups.push(group);
    }
  }
  return groups;
}

/** 重力下落：每列内的非空格子落到底部，空格上浮；不横向移动。 */
export function applyGravity<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  empty: (v: T) => boolean,
): GravityResult<T> {
  const out = cloneGrid(grid);
  let emptyVal: T | undefined;
  let hasEmpty = false;
  for (let r = 0; r < rows && !hasEmpty; r++) {
    for (let c = 0; c < cols; c++) {
      if (empty(grid[r][c])) {
        emptyVal = grid[r][c];
        hasEmpty = true;
        break;
      }
    }
  }
  if (!hasEmpty) return { grid: out, moved: 0 };
  let moved = 0;
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const v = grid[r][c];
      if (!empty(v)) {
        if (write !== r) moved++;
        out[write][c] = v;
        write--;
      }
    }
    for (let r = write; r >= 0; r--) {
      out[r][c] = emptyVal as T;
    }
  }
  return { grid: out, moved };
}

/**
 * 补位：把空格用 spawn 填入（不改动已有非空格）。
 * spawn(r, c, order) 的 order 是按“从下到上、从左到右”的填充序号。
 */
export function refill<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  empty: (v: T) => boolean,
  spawn: (r: number, c: number, order: number) => T,
): RefillResult<T> {
  const out = cloneGrid(grid);
  const spawned: Pos[] = [];
  let order = 0;
  let moved = 0;
  for (let c = 0; c < cols; c++) {
    for (let r = rows - 1; r >= 0; r--) {
      if (!empty(out[r][c])) continue;
      out[r][c] = spawn(r, c, order++);
      spawned.push({ r, c });
      moved++;
    }
  }
  return { grid: out, moved, spawned };
}

/** 先重力下落，再补位填满空格。 */
export function collapseAndRefill<T>(
  grid: readonly (readonly T[])[],
  rows: number,
  cols: number,
  empty: (v: T) => boolean,
  spawn: (r: number, c: number, order: number) => T,
): CollapseResult<T> {
  const g = applyGravity(grid, rows, cols, empty);
  const r = refill(g.grid, rows, cols, empty, spawn);
  return { grid: r.grid, moved: g.moved + r.moved, spawned: r.spawned };
}

/**
 * 按权重挑选下标；roll 取 [0,1)。权重非正或为空时回退到第一个下标 0。
 */
export function pickWeighted(weights: readonly number[], roll: number): number {
  let total = 0;
  for (const w of weights) total += w > 0 ? w : 0;
  if (total <= 0) return 0;
  const clamped = Math.min(0.999999999, Math.max(0, roll));
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i] > 0 ? weights[i] : 0;
    acc += w / total;
    if (clamped < acc) return i;
  }
  return weights.length - 1;
}

/** 以确定性种子打乱一份「袋抽」序列（Fisher–Yates + LCG）。 */
export function shuffledBag<T>(items: readonly T[], seed: number): T[] {
  const out = items.slice();
  let s = (seed >>> 0) || 1;
  const next = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}