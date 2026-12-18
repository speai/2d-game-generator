import type {
  ActionNonogram,
  CellNonogram,
  ConfigNonogram,
  EventNonogram,
  NonogramPack,
  NonogramSize,
  PatternNonogram,
  ResolvedConfigNonogram,
  ResultNonogram,
  StateNonogram,
} from './types';

export const SIZES: readonly NonogramSize[] = [5, 10, 15];
export const PACKS: readonly NonogramPack[] = ['framed', 'space'];

const PATTERNS: Record<NonogramPack, PatternNonogram[]> = {
  framed: [
    { name: '爱心', rows: ['01110', '11111', '11111', '01110', '00100'] },
    { name: '小屋', rows: ['00100', '01110', '11111', '10101', '10101'] },
    { name: '小猫', rows: ['10001', '11011', '11111', '10101', '01010'] },
    { name: '音符', rows: ['00111', '00101', '00100', '11100', '11100'] },
    { name: '星星', rows: ['00100', '00100', '11111', '01110', '01010'] },
  ],
  space: [
    { name: '火箭', rows: ['00100', '01110', '01110', '10101', '00100'] },
    { name: '月亮', rows: ['00110', '01100', '11000', '01100', '00110'] },
    { name: '飞碟', rows: ['00100', '01110', '11111', '01110', '10101'] },
    { name: '行星', rows: ['01110', '11011', '11011', '01110', '10101'] },
    { name: '卫星', rows: ['01010', '11111', '01010', '01000', '01110'] },
  ],
};

export function normalizeConfigNonogram(config?: ConfigNonogram): ResolvedConfigNonogram {
  const size: NonogramSize = config?.size === 10 || config?.size === 15 ? config.size : 5;
  const pack: NonogramPack = config?.pack === 'space' ? 'space' : 'framed';
  return { size, pack };
}

export function lineClues(line: readonly (0 | 1)[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out.length ? out : [0];
}

export function upscalePattern(pattern: PatternNonogram, size: NonogramSize): string[] {
  const factor = size / 5;
  const out: string[] = [];
  for (const row of pattern.rows) {
    let expanded = '';
    for (const ch of row) expanded += ch.repeat(factor);
    for (let i = 0; i < factor; i++) out.push(expanded);
  }
  return out;
}

export function computeClues(solution: readonly string[]): { rows: number[][]; cols: number[][] } {
  const size = solution.length;
  const rows: number[][] = [];
  for (const row of solution) rows.push(lineClues([...row].map((c) => (c === '1' ? 1 : 0))));
  const cols: number[][] = [];
  for (let c = 0; c < size; c++) {
    const line: (0 | 1)[] = [];
    for (let r = 0; r < size; r++) line.push(solution[r]?.[c] === '1' ? 1 : 0);
    cols.push(lineClues(line));
  }
  return { rows, cols };
}

export function cluesFromCells(size: number, cells: readonly CellNonogram[]): { rows: number[][]; cols: number[][] } {
  const rows: number[][] = [];
  for (let r = 0; r < size; r++) {
    const line: (0 | 1)[] = [];
    for (let c = 0; c < size; c++) line.push(cells[r * size + c] === 1 ? 1 : 0);
    rows.push(lineClues(line));
  }
  const cols: number[][] = [];
  for (let c = 0; c < size; c++) {
    const line: (0 | 1)[] = [];
    for (let r = 0; r < size; r++) line.push(cells[r * size + c] === 1 ? 1 : 0);
    cols.push(lineClues(line));
  }
  return { rows, cols };
}

function sameClues(a: number[][], b: number[][]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] as number[];
    const y = b[i] as number[];
    if (x.length !== y.length) return false;
    for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) return false;
  }
  return true;
}

export function createInitialState(seed: number, config?: ConfigNonogram): StateNonogram {
  const { size, pack } = normalizeConfigNonogram(config);
  const pool = PATTERNS[pack];
  const patternIndex = Math.abs(Math.floor(seed)) % pool.length;
  const pattern = pool[patternIndex] as PatternNonogram;
  const solution = upscalePattern(pattern, size);
  const { rows, cols } = computeClues(solution);
  return {
    size,
    pack,
    patternIndex,
    patternName: size === 5 ? pattern.name : `${pattern.name}·${size}×${size}`,
    solution,
    rowClues: rows,
    colClues: cols,
    cells: new Array<CellNonogram>(size * size).fill(0),
    status: 'playing',
    moves: 0,
  };
}

export function nextPatternSeed(state: StateNonogram): number {
  return state.patternIndex + 1;
}

export function isSolved(state: StateNonogram): boolean {
  const actual = cluesFromCells(state.size, state.cells);
  return sameClues(actual.rows, state.rowClues) && sameClues(actual.cols, state.colClues);
}

export function dispatch(state: StateNonogram, action: ActionNonogram): ResultNonogram {
  const events: EventNonogram[] = [];
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const total = state.size * state.size;
  if (!Number.isInteger(action.index) || action.index < 0 || action.index >= total) {
    return { state, events: [{ type: 'invalid' }] };
  }
  const current = state.cells[action.index] as CellNonogram;
  let next: CellNonogram;
  if (action.type === 'fill') next = current === 1 ? 0 : 1;
  else if (action.type === 'mark') next = current === 2 ? 0 : 2;
  else next = 0;
  if (next === current) return { state, events };

  const cells = state.cells.slice();
  cells[action.index] = next;
  const moves = state.moves + 1;
  const solved = isSolved({ ...state, cells });
  const nextState: StateNonogram = {
    ...state,
    cells,
    moves,
    status: solved ? 'won' : 'playing',
  };
  events.push({ type: 'change', index: action.index, value: next });
  if (solved) events.push({ type: 'win', moves });
  return { state: nextState, events };
}

export function solutionCells(state: StateNonogram): CellNonogram[] {
  return state.solution.join('').split('').map((c) => (c === '1' ? 1 : 0));
}