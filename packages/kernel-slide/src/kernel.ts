import type {
  ActionSlide,
  ConfigSlide,
  EventSlide,
  ResolvedConfigSlide,
  ResultSlide,
  SlideBlock,
  SlideLayout,
  SlideLimit,
  SlideMove,
  SlideSize,
  StateSlide,
} from './types';
import { SLIDE_LAYOUTS } from './layouts';

export const SLIDE_SIZES: readonly SlideSize[] = [3, 4, 5];

const LAYOUTS = SLIDE_LAYOUTS;

export function normalizeConfigSlide(config?: ConfigSlide): ResolvedConfigSlide {
  const size: SlideSize = config?.size === 4 || config?.size === 5 ? config.size : 3;
  const limit: SlideLimit = config?.limit === 'strict' ? 'strict' : 'relaxed';
  return { size, limit };
}

export function layoutFor(size: SlideSize): SlideLayout {
  return LAYOUTS[size];
}

function cloneBlocks(blocks: readonly SlideBlock[]): SlideBlock[] {
  return blocks.map((b) => ({ ...b }));
}

function overlaps(a: SlideBlock, b: SlideBlock): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function canMove(state: StateSlide, id: string, dx: number, dy: number): boolean {
  if (state.status !== 'playing') return false;
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) return false;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const block = state.blocks.find((b) => b.id === id);
  if (!block) return false;
  const nx = block.x + dx;
  const ny = block.y + dy;
  if (nx < 0 || ny < 0 || nx + block.w > state.w || ny + block.h > state.h) return false;
  const moved: SlideBlock = { ...block, x: nx, y: ny };
  for (const other of state.blocks) {
    if (other.id === id) continue;
    if (overlaps(moved, other)) return false;
  }
  return true;
}

export function isSolvedBlocks(_w: number, h: number, exitCol: number, blocks: readonly SlideBlock[]): boolean {
  const main = blocks.find((b) => b.id === 'M');
  if (!main) return false;
  return main.w === 2 && main.h === 2 && main.x === exitCol && main.y === h - 2;
}

export function maxMovesFor(limit: SlideLimit, par: number): number {
  return limit === 'strict' ? par : par * 2;
}

export function createInitialState(seed: number, config?: ConfigSlide): StateSlide {
  void seed;
  const { size, limit } = normalizeConfigSlide(config);
  const layout = layoutFor(size);
  const initial = cloneBlocks(layout.blocks);
  const par = layout.solution.length;
  return {
    size,
    limit,
    w: layout.w,
    h: layout.h,
    exitCol: layout.exitCol,
    blocks: cloneBlocks(initial),
    initial,
    moves: 0,
    par,
    maxMoves: maxMovesFor(limit, par),
    history: [],
    status: 'playing',
  };
}

export function createStateFromLayout(layout: SlideLayout, limit: SlideLimit = 'relaxed'): StateSlide {
  const initial = cloneBlocks(layout.blocks);
  const par = layout.solution.length;
  return {
    size: layout.size,
    limit,
    w: layout.w,
    h: layout.h,
    exitCol: layout.exitCol,
    blocks: cloneBlocks(initial),
    initial,
    moves: 0,
    par,
    maxMoves: maxMovesFor(limit, par),
    history: [],
    status: 'playing',
  };
}

export function dispatch(state: StateSlide, action: ActionSlide): ResultSlide {
  const events: EventSlide[] = [];
  if (action.type === 'reset') {
    if (state.moves === 0 && state.status === 'playing' && state.history.length === 0) {
      return { state, events };
    }
    const fresh = createStateFromLayout(layoutFor(state.size), state.limit);
    events.push({ type: 'reset' });
    return { state: fresh, events };
  }

  if (action.type === 'undo') {
    if (state.history.length === 0) return { state, events: [{ type: 'invalid' }] };
    const history = state.history.slice();
    const prev = history.pop() as SlideBlock[];
    const nextState: StateSlide = {
      ...state,
      blocks: cloneBlocks(prev),
      history,
      moves: Math.max(0, state.moves - 1),
      status: 'playing',
    };
    events.push({ type: 'undo' });
    return { state: nextState, events };
  }

  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  if (!canMove(state, action.id, action.dx, action.dy)) return { state, events: [{ type: 'invalid' }] };

  const blocks = state.blocks.map((b) =>
    b.id === action.id ? { ...b, x: b.x + action.dx, y: b.y + action.dy } : { ...b },
  );
  const history = [...state.history, cloneBlocks(state.blocks)];
  const moves = state.moves + 1;
  const won = isSolvedBlocks(state.w, state.h, state.exitCol, blocks);
  const lost = !won && moves >= state.maxMoves;
  const nextState: StateSlide = {
    ...state,
    blocks,
    history,
    moves,
    status: won ? 'won' : lost ? 'lost' : 'playing',
  };
  events.push({ type: 'move', id: action.id, dx: action.dx, dy: action.dy });
  if (won) events.push({ type: 'win', moves });
  else if (lost) events.push({ type: 'lost', moves });
  return { state: nextState, events };
}

/** Applies a layout's stored solution from the initial state (used by tests/tutorials). */
export function applySolution(state: StateSlide, moves: readonly SlideMove[]): StateSlide {
  let s = state;
  for (const m of moves) {
    if (s.status !== 'playing') break;
    s = dispatch(s, { type: 'move', id: m.id, dx: m.dx, dy: m.dy }).state;
  }
  return s;
}

export function legalMoves(state: StateSlide): SlideMove[] {
  const out: SlideMove[] = [];
  if (state.status !== 'playing') return out;
  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const b of state.blocks) {
    for (const [dx, dy] of dirs) {
      if (canMove(state, b.id, dx, dy)) out.push({ id: b.id, dx, dy });
    }
  }
  return out;
}