/**
 * @games/kernel-hex-block — 六边形拼盘（无尽高分）
 *
 * 半径 3 或 4 的尖顶六边形棋盘（37 / 61 格），每轮给出 3 块多连六边形拼块，
 * 选中后点击合法锚点放入；填满任意一条完整轴向直线（3 个方向）即消除并计分，
 * 连续消除叠加倍率；队列中没有任何拼块可放时结束。
 */
import { hexInRadius, hexKey, type Hex } from '@games/space';

export type HexSize = 3 | 4;
export type HexShapePack = 'basic' | 'full';

export interface HexConfig {
  size: HexSize;
  shapes: HexShapePack;
}

export interface HexOffset {
  dq: number;
  dr: number;
}

export interface HexShapeDef {
  id: string;
  pack: 'basic' | 'full';
  weight: number;
  cells: HexOffset[];
}

export interface HexPiece {
  uid: number;
  shape: string;
  color: number;
  cells: HexOffset[];
}

export interface StateHexBlock {
  seed: number;
  rng: number;
  radius: HexSize;
  shapes: HexShapePack;
  /** 仅保存已占用格：key 为 "q,r"，值为颜色 1..6 */
  board: Record<string, number>;
  bag: string[];
  queue: HexPiece[];
  nextUid: number;
  selected: number;
  score: number;
  lines: number;
  cleared: number;
  placements: number;
  chain: number;
  bestChain: number;
  hints: number;
  status: 'playing' | 'done';
  endedReason: string;
  lastEvent: string;
  lastPoints: number;
  lastLines: number;
  lastCells: Hex[];
  lastPiece: string;
  lastAnchor: Hex | null;
  lastVia: 'tap' | 'hint' | null;
}

export type HexBlockAction =
  | { type: 'select'; index: number }
  | { type: 'place'; index: number; q: number; r: number }
  | { type: 'hint' }
  | { type: 'reset' };

export interface HexBlockResult {
  state: StateHexBlock;
  events: string[];
}

export const HEX_SHAPES: readonly HexShapeDef[] = [
  { id: 'dot', pack: 'basic', weight: 2, cells: [{ dq: 0, dr: 0 }] },
  { id: 'duo', pack: 'basic', weight: 4, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }] },
  { id: 'line3', pack: 'basic', weight: 3, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 2, dr: 0 }] },
  { id: 'bend3', pack: 'basic', weight: 3, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 0, dr: 1 }] },
  { id: 'rhomb4', pack: 'full', weight: 2, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 0, dr: 1 }, { dq: 1, dr: 1 }] },
  { id: 'zig4', pack: 'full', weight: 2, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 1, dr: 1 }, { dq: 2, dr: 1 }] },
  { id: 'fork4', pack: 'full', weight: 1, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 0, dr: 1 }, { dq: -1, dr: 1 }] },
];

export const HEX_SHAPE_MAP: Record<string, HexShapeDef> = Object.fromEntries(HEX_SHAPES.map((s) => [s.id, s]));

export function normalizeConfigHexBlock(input?: Partial<Record<string, unknown>>): HexConfig {
  const rawSize = Number(input?.size);
  const size: HexSize = rawSize === 4 ? 4 : 3;
  const shapes: HexShapePack = input?.shapes === 'full' ? 'full' : 'basic';
  return { size, shapes };
}

export function hexBlockCellCount(radius: HexSize): number {
  return 3 * radius * radius + 3 * radius + 1;
}

/** 半径内全部棋盘格（按 r 再 q 排序，便于稳定渲染与提示扫描）。 */
export function hexBlockCells(radius: HexSize): Hex[] {
  const out: Hex[] = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      if (hexInRadius({ q, r }, radius)) out.push({ q, r });
    }
  }
  return out;
}

/** 棋盘上所有完整轴向直线（3 个方向、每条长度 radius+1 至 2*radius+1）。 */
export function hexBlockLines(radius: HexSize): Hex[][] {
  const lines: Hex[][] = [];
  for (let c = -radius; c <= radius; c++) {
    // 固定 r = c，q 变化
    const l1: Hex[] = [];
    for (let q = -radius; q <= radius; q++) if (hexInRadius({ q, r: c }, radius)) l1.push({ q, r: c });
    lines.push(l1);
    // 固定 q = c，r 变化
    const l2: Hex[] = [];
    for (let r = -radius; r <= radius; r++) if (hexInRadius({ q: c, r }, radius)) l2.push({ q: c, r });
    lines.push(l2);
    // 固定 s = q + r = c
    const l3: Hex[] = [];
    for (let q = -radius; q <= radius; q++) {
      const r = c - q;
      if (hexInRadius({ q, r }, radius)) l3.push({ q, r });
    }
    lines.push(l3);
  }
  return lines;
}

function nextRngValue(rng: number): { value: number; rng: number } {
  const next = (Math.imul(rng >>> 0, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, rng: next };
}

function shapePool(shapes: HexShapePack): string[] {
  const pool: string[] = [];
  for (const def of HEX_SHAPES) {
    if (def.pack === 'full' && shapes !== 'full') continue;
    for (let i = 0; i < def.weight; i++) pool.push(def.id);
  }
  return pool;
}

function refillBag(shapes: HexShapePack, rngStart: number): { bag: string[]; rng: number } {
  const bag = shapePool(shapes);
  let rng = rngStart;
  for (let i = bag.length - 1; i > 0; i--) {
    const n = nextRngValue(rng);
    rng = n.rng;
    const j = Math.floor(n.value * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return { bag, rng };
}

function drawPiece(
  uid: number,
  shapes: HexShapePack,
  bagStart: string[],
  rngStart: number,
): { piece: HexPiece; bag: string[]; rng: number; nextUid: number } {
  let bag = bagStart;
  let rng = rngStart;
  if (!bag.length) {
    const refill = refillBag(shapes, rng);
    bag = refill.bag;
    rng = refill.rng;
  }
  const shapeId = bag[bag.length - 1];
  const def = HEX_SHAPE_MAP[shapeId];
  const nextBag = bag.slice(0, -1);
  const piece: HexPiece = {
    uid,
    shape: shapeId,
    color: ((uid - 1) % 6) + 1,
    cells: def.cells.map((c) => ({ ...c })),
  };
  return { piece, bag: nextBag, rng, nextUid: uid + 1 };
}

function makeEmptyWithQueue(seed: number, cfg: HexConfig): StateHexBlock {
  let rng = (Math.floor(Math.abs(seed)) || 1) >>> 0;
  rng = (Math.imul(rng ^ 0x9e3779b9, 22695477) + 1) >>> 0;
  let bag: string[] = [];
  const queue: HexPiece[] = [];
  let nextUid = 1;
  for (let i = 0; i < 3; i++) {
    const draw = drawPiece(nextUid, cfg.shapes, bag, rng);
    queue.push(draw.piece);
    bag = draw.bag;
    rng = draw.rng;
    nextUid = draw.nextUid;
  }
  return {
    seed: Math.floor(seed) || 1,
    rng,
    radius: cfg.size,
    shapes: cfg.shapes,
    board: {},
    bag,
    queue,
    nextUid,
    selected: -1,
    score: 0,
    lines: 0,
    cleared: 0,
    placements: 0,
    chain: 0,
    bestChain: 0,
    hints: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: 'start',
    lastPoints: 0,
    lastLines: 0,
    lastCells: [],
    lastPiece: '',
    lastAnchor: null,
    lastVia: null,
  };
}

export function createStateHexBlock(seed: number, config?: Partial<HexConfig>): StateHexBlock {
  return makeEmptyWithQueue(seed, normalizeConfigHexBlock(config));
}

export function hexBlockConfig(state: StateHexBlock): HexConfig {
  return { size: state.radius, shapes: state.shapes };
}

export function hexBlockPieceCells(piece: Pick<HexPiece, 'cells'>, q: number, r: number): Hex[] {
  return piece.cells.map((o) => ({ q: q + o.dq, r: r + o.dr }));
}

/** 某块拼块在当前棋盘上的全部合法锚点（锚点对应 offsets[0] 即 (0,0)）。 */
export function findHexPlacements(state: StateHexBlock, index: number): Hex[] {
  const piece = state.queue[index];
  if (!piece) return [];
  const out: Hex[] = [];
  for (const anchor of hexBlockCells(state.radius)) {
    let ok = true;
    for (const cell of hexBlockPieceCells(piece, anchor.q, anchor.r)) {
      if (!hexInRadius(cell, state.radius) || state.board[hexKey(cell.q, cell.r)] > 0) {
        ok = false;
        break;
      }
    }
    if (ok) out.push(anchor);
  }
  return out;
}

/** 第一块可放拼块与第一个合法锚点；没有可放拼块时返回 null。 */
export function hexBlockHint(state: StateHexBlock): { index: number; q: number; r: number } | null {
  for (let i = 0; i < state.queue.length; i++) {
    const placements = findHexPlacements(state, i);
    if (placements.length) return { index: i, q: placements[0].q, r: placements[0].r };
  }
  return null;
}

function completedLines(board: Record<string, number>, radius: HexSize): Hex[][] {
  return hexBlockLines(radius).filter((line) => line.every((c) => (board[hexKey(c.q, c.r)] ?? 0) > 0));
}

function hasAnyPlacement(state: StateHexBlock, board: Record<string, number>): boolean {
  for (const piece of state.queue) {
    for (const anchor of hexBlockCells(state.radius)) {
      let ok = true;
      for (const cell of hexBlockPieceCells(piece, anchor.q, anchor.r)) {
        if (!hexInRadius(cell, state.radius) || (board[hexKey(cell.q, cell.r)] ?? 0) > 0) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

function blocked(state: StateHexBlock): HexBlockResult {
  return { state: { ...state, lastEvent: 'blocked', lastVia: null }, events: ['blocked'] };
}

function applyPlace(
  state: StateHexBlock,
  index: number,
  q: number,
  r: number,
  via: 'tap' | 'hint',
  baseEvents: string[],
): HexBlockResult {
  const piece = state.queue[index];
  const anchor = { q, r };
  if (!piece || !Number.isInteger(q) || !Number.isInteger(r)) return blocked(state);
  const cells = hexBlockPieceCells(piece, q, r);
  for (const cell of cells) {
    if (!hexInRadius(cell, state.radius) || state.board[hexKey(cell.q, cell.r)] > 0) return blocked(state);
  }
  const board = { ...state.board };
  for (const cell of cells) board[hexKey(cell.q, cell.r)] = piece.color;
  const remainingQueue = state.queue.slice();
  remainingQueue.splice(index, 1);
  const draw = drawPiece(state.nextUid, state.shapes, state.bag, state.rng);
  remainingQueue.push(draw.piece);

  const linesHit = completedLines(board, state.radius);
  let chain = 0;
  let points = 0;
  let clearedNow = 0;
  let lastEvent = 'place';
  let lastCells: Hex[] = cells.map((c) => ({ ...c }));
  const events = [...baseEvents, 'place'];

  if (linesHit.length > 0) {
    const cellsMap = new Map<string, Hex>();
    for (const line of linesHit) for (const c of line) cellsMap.set(hexKey(c.q, c.r), c);
    lastCells = Array.from(cellsMap.values());
    for (const c of lastCells) delete board[hexKey(c.q, c.r)];
    chain = state.chain + 1;
    clearedNow = lastCells.length;
    points = clearedNow * 10 * chain + Math.max(0, linesHit.length - 1) * 50;
    lastEvent = 'clear';
    events.push('clear');
  }

  const next: StateHexBlock = {
    ...state,
    board,
    bag: draw.bag,
    rng: draw.rng,
    nextUid: draw.nextUid,
    queue: remainingQueue,
    selected: -1,
    placements: state.placements + 1,
    score: state.score + points,
    lines: state.lines + linesHit.length,
    cleared: state.cleared + clearedNow,
    chain,
    bestChain: Math.max(state.bestChain, chain),
    lastEvent,
    lastPoints: points,
    lastLines: linesHit.length,
    lastCells,
    lastPiece: piece.shape,
    lastAnchor: anchor,
    lastVia: via,
  };

  if (!hasAnyPlacement(next, board)) {
    return {
      state: { ...next, status: 'done', endedReason: 'full', lastEvent: 'over', lastVia: via },
      events: [...events, 'over'],
    };
  }
  return { state: next, events };
}

export function dispatchHexBlock(state: StateHexBlock, action: HexBlockAction): HexBlockResult {
  if (action.type === 'reset') {
    return { state: createStateHexBlock(state.seed, hexBlockConfig(state)), events: ['reset'] };
  }
  if (state.status !== 'playing') return blocked(state);
  if (action.type === 'select') {
    if (!Number.isInteger(action.index) || action.index < 0 || action.index >= state.queue.length) return blocked(state);
    return {
      state: { ...state, selected: action.index, lastEvent: 'select', lastVia: null, lastPoints: 0, lastLines: 0 },
      events: ['select'],
    };
  }
  if (action.type === 'place') {
    return applyPlace(state, action.index, action.q, action.r, 'tap', []);
  }
  if (action.type === 'hint') {
    if (state.status !== 'playing') return blocked(state);
    const hint = hexBlockHint(state);
    if (!hint) {
      return {
        state: { ...state, status: 'done', endedReason: 'full', lastEvent: 'over', lastVia: 'hint', hints: state.hints + 1 },
        events: ['over'],
      };
    }
    const placed = applyPlace({ ...state, hints: state.hints + 1 }, hint.index, hint.q, hint.r, 'hint', ['hint']);
    return placed;
  }
  return blocked(state);
}