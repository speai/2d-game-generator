/**
 * @games/lexicon — 文字与词趣模板共用底座（零运行时依赖）
 *
 * 纯函数、零第三方依赖、不触碰 DOM。统一提供：
 *  - 网格单元 / 方向 / 直线路径：cellKey / parseCells / formatCells / lineCells / lineBetween
 *  - 找词词格：canPlaceWord / writeWord / buildWordSearch
 *  - 填字棋盘：buildCrossword
 *  - 汉字与词表小工具：uniqueChars / pickDistractors
 */

export interface Cell {
  r: number;
  c: number;
}

export type Direction = readonly [number, number];
export type Rng = () => number;

/** 找词允许的 4 个正向（右 / 下 / 右下 / 左下）；词表横竖斜均可读。 */
export const WORD_DIRECTIONS: readonly Direction[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function parseCells(spec: string): Cell[] {
  return String(spec ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [r, c] = part.split(',').map(Number);
      return { r: Number.isFinite(r) ? r : 0, c: Number.isFinite(c) ? c : 0 };
    });
}

export function formatCells(cells: readonly Cell[]): string {
  return cells.map((cell) => cellKey(cell.r, cell.c)).join(';');
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.r === b.r && a.c === b.c;
}

export function lineCells(start: Cell, dir: Direction, len: number): Cell[] {
  const [dr, dc] = dir;
  const out: Cell[] = [];
  for (let i = 0; i < len; i++) out.push({ r: start.r + dr * i, c: start.c + dc * i });
  return out;
}

/** 返回 a→b 的整数直线单元（含端点）；不在同一行 / 列 / 45° 斜线时返回空数组。 */
export function lineBetween(a: Cell, b: Cell): Cell[] {
  const dr = b.r - a.r;
  const dc = b.c - a.c;
  if (dr === 0 && dc === 0) return [{ r: a.r, c: a.c }];
  if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return [];
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  const out: Cell[] = [];
  for (let i = 0; i <= len; i++) out.push({ r: a.r + sr * i, c: a.c + sc * i });
  return out;
}

export function inGrid(grid: readonly (readonly string[])[], cell: Cell): boolean {
  return cell.r >= 0 && cell.r < grid.length && cell.c >= 0 && cell.c < (grid[cell.r]?.length ?? 0);
}

/** 词能否放入当前网格（越界、冲突或非法字符都返回 false）。 */
export function canPlaceWord(
  grid: readonly (readonly string[])[],
  cells: readonly Cell[],
  word: string,
): boolean {
  if (!word || cells.length !== Array.from(word).length) return false;
  const chars = Array.from(word);
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i] as Cell;
    if (!inGrid(grid, cell)) return false;
    const existing = grid[cell.r]?.[cell.c] ?? '';
    if (existing !== '' && existing !== chars[i]) return false;
  }
  return true;
}

export function writeWord(grid: string[][], cells: readonly Cell[], word: string): void {
  const chars = Array.from(word);
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i] as Cell;
    if (!inGrid(grid, cell)) continue;
    const row = grid[cell.r] as string[];
    row[cell.c] = chars[i] as string;
  }
}

export interface WordPlacement {
  word: string;
  cells: Cell[];
}

export interface WordSearchBoard {
  size: number;
  grid: string[][];
  placements: WordPlacement[];
}

/**
 * 生成保证全部词可放入的找词棋盘：随机洗牌词序（长词优先），
 * 每次从所有合法位置里随机挑一个；极端失败时整盘重来。
 */
export function buildWordSearch(
  words: readonly string[],
  size: number,
  rng: Rng,
  fillers: string,
): WordSearchBoard {
  const unique = [...new Set(words.map((w) => w.trim()).filter(Boolean))];
  const safeSize = Math.max(3, Math.floor(size));
  const fillerChars = Array.from(fillers).filter(Boolean);
  if (!fillerChars.length) throw new Error('buildWordSearch: fillers must not be empty');
  if (unique.some((w) => Array.from(w).length > safeSize)) throw new Error('buildWordSearch: word longer than grid');

  const shuffle = <T,>(items: readonly T[]): T[] => {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  };

  for (let attempt = 0; attempt < 160; attempt++) {
    const grid: string[][] = Array.from({ length: safeSize }, () => Array.from({ length: safeSize }, () => ''));
    const ordered = shuffle(unique).sort((a, b) => Array.from(b).length - Array.from(a).length);
    const placed = new Map<string, WordPlacement>();
    let ok = true;
    for (const word of ordered) {
      const len = Array.from(word).length;
      const candidates: { cells: Cell[] }[] = [];
      for (const dir of WORD_DIRECTIONS) {
        for (let r = 0; r < safeSize; r++) {
          for (let c = 0; c < safeSize; c++) {
            const cells = lineCells({ r, c }, dir, len);
            if (canPlaceWord(grid, cells, word)) candidates.push({ cells });
          }
        }
      }
      if (!candidates.length) {
        ok = false;
        break;
      }
      const pick = candidates[Math.floor(rng() * candidates.length)] as { cells: Cell[] };
      writeWord(grid, pick.cells, word);
      placed.set(word, { word, cells: pick.cells });
    }
    if (!ok) continue;
    for (let r = 0; r < safeSize; r++) {
      for (let c = 0; c < safeSize; c++) {
        if (!grid[r]?.[c]) (grid[r] as string[])[c] = fillerChars[Math.floor(rng() * fillerChars.length)] as string;
      }
    }
    return { size: safeSize, grid, placements: unique.map((word) => placed.get(word) as WordPlacement) };
  }
  throw new Error('buildWordSearch: unable to place all words');
}

export type CrosswordDirection = 'across' | 'down';

export interface CrosswordEntrySpec {
  id: string;
  row: number;
  col: number;
  dir: CrosswordDirection;
  word: string;
  clue: string;
}

export interface CrosswordEntry extends CrosswordEntrySpec {
  cells: Cell[];
}

export interface CrosswordBoard {
  rows: number;
  cols: number;
  /** 空格为 ''，词格为对应汉字。 */
  solution: string[][];
  entries: CrosswordEntry[];
}

export function crosswordEntryCells(spec: Pick<CrosswordEntrySpec, 'row' | 'col' | 'dir' | 'word'>): Cell[] {
  const dr = spec.dir === 'down' ? 1 : 0;
  const dc = spec.dir === 'across' ? 1 : 0;
  return lineCells({ r: spec.row, c: spec.col }, [dr, dc], Array.from(spec.word).length);
}

/** 根据固定词条坐标生成填字棋盘；越界或交叉字符冲突时抛错，方便测试兜底。 */
export function buildCrossword(
  rows: number,
  cols: number,
  specs: readonly CrosswordEntrySpec[],
): CrosswordBoard {
  const safeRows = Math.max(1, Math.floor(rows));
  const safeCols = Math.max(1, Math.floor(cols));
  const solution: string[][] = Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => ''));
  const entries: CrosswordEntry[] = [];
  for (const spec of specs) {
    const cells = crosswordEntryCells(spec);
    const chars = Array.from(spec.word);
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i] as Cell;
      if (cell.r < 0 || cell.r >= safeRows || cell.c < 0 || cell.c >= safeCols) {
        throw new Error(`buildCrossword: entry ${spec.id} out of bounds`);
      }
      const existing = solution[cell.r]?.[cell.c] ?? '';
      if (existing && existing !== chars[i]) {
        throw new Error(`buildCrossword: conflict at ${cellKey(cell.r, cell.c)} for ${spec.id}`);
      }
      (solution[cell.r] as string[])[cell.c] = chars[i] as string;
    }
    entries.push({ ...spec, cells });
  }
  return { rows: safeRows, cols: safeCols, solution, entries };
}

export function uniqueChars(words: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const word of words) {
    for (const ch of Array.from(word)) {
      if (!seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    }
  }
  return out;
}

/** 从候选池中挑出遮罩项（排除 correct 与 exclude 中已有项），用于选字干扰项。 */
export function pickDistractors(
  pool: readonly string[],
  correct: string,
  exclude: readonly string[],
  count: number,
  rng: Rng,
): string[] {
  const blocked = new Set<string>([correct, ...exclude]);
  const candidates = [...new Set(pool)].filter((item) => !blocked.has(item));
  const out: string[] = [];
  while (out.length < count && candidates.length) {
    const idx = Math.floor(rng() * candidates.length);
    const [picked] = candidates.splice(idx, 1);
    if (picked) out.push(picked);
  }
  return out;
}