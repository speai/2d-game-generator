import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  BubbleColor,
  BubbleRow,
  CellRef,
  CommandBubble,
  ConfigBubble,
  EventBubble,
  FlyingBubble,
  StateBubble,
} from './types';

export const KERNEL_ID = 'bubble';
export const KERNEL_VERSION = '1.0.0';
export const WORLD_W = 360;
export const WORLD_H = 640;
export const R = 15;
export const ROW_H = R * Math.sqrt(3);
export const TOP = 36;
export const COLS = 12;
export const MAX_ROWS = 16;
export const INITIAL_ROWS = 5;
export const SHOOTER_X = 180;
export const SHOOTER_Y = 590;
export const BARREL = 26;
export const SHOT_SPEED = 680;
export const MAX_ANGLE_DEG = 78;
export const MIN_MATCH = 3;
export const POP_POINTS = 10;
export const EXTRA_POP_POINTS = 10;
export const DROP_POINTS = 20;
export const DEATH_LINE_Y = TOP + R + (MAX_ROWS - 1) * ROW_H + R;
const SUBSTEP_MS = 8;

export const BUBBLE_COLORS: readonly BubbleColor[] = ['coral', 'amber', 'mint', 'sky', 'violet', 'rose'];
export const BUBBLE_COLOR_HEX: Readonly<Record<BubbleColor, string>> = {
  coral: '#ef6f6c',
  amber: '#f6b23c',
  mint: '#4bbf8f',
  sky: '#4aa8e0',
  violet: '#9a7be0',
  rose: '#ec6fb0',
};
export const BUBBLE_COLOR_COUNTS: readonly number[] = [4, 5, 6];
export const BUBBLE_PUSH_EVERY: readonly number[] = [9, 7, 5];

export interface NormalizedBubbleConfig {
  readonly colors: number;
  readonly pushEvery: number;
  readonly guide: boolean;
}

export function normalizeConfigBubble(config: ConfigBubble = {}): NormalizedBubbleConfig {
  const colors = typeof config.colors === 'number' && BUBBLE_COLOR_COUNTS.includes(config.colors) ? config.colors : 5;
  const pushEvery = typeof config.pushEvery === 'number' && BUBBLE_PUSH_EVERY.includes(config.pushEvery) ? config.pushEvery : 7;
  const guide = config.guide !== false;
  return { colors, pushEvery, guide };
}

export function rowLength(odd: boolean): number {
  return odd ? COLS - 1 : COLS;
}

export function cellCenterX(odd: boolean, col: number): number {
  return odd ? 2 * R + col * 2 * R : R + col * 2 * R;
}

export function rowCenterY(row: number): number {
  return TOP + R + row * ROW_H;
}

export function cellCenter(row: number, col: number, rows: readonly BubbleRow[]): { x: number; y: number } {
  const odd = rows[row]?.odd ?? row % 2 === 1;
  return { x: cellCenterX(odd, col), y: rowCenterY(row) };
}

/** Hex-grid neighbours of (row, col); only in-bounds coordinates are returned. */
export function neighborsOf(rows: readonly BubbleRow[], row: number, col: number): CellRef[] {
  const out: CellRef[] = [];
  const cur = rows[row];
  if (!cur) return out;
  const push = (r: number, c: number): void => {
    const target = rows[r];
    if (!target || c < 0 || c >= target.cells.length) return;
    out.push({ row: r, col: c });
  };
  push(row, col - 1);
  push(row, col + 1);
  const above = cur.odd ? [col, col + 1] : [col - 1, col];
  for (const c of above) {
    push(row - 1, c);
    push(row + 1, c);
  }
  return out;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function pickColor(rng: Rng, colors: number): BubbleColor {
  return BUBBLE_COLORS[Math.floor(rng.next() * colors)] ?? 'coral';
}

function emptyRow(odd: boolean, color?: BubbleColor): BubbleRow {
  const len = rowLength(odd);
  return { odd, cells: Array.from({ length: len }, () => color ?? null) };
}

function fillRow(rng: Rng, odd: boolean, colors: number): BubbleRow {
  const len = rowLength(odd);
  return { odd, cells: Array.from({ length: len }, () => pickColor(rng, colors)) };
}

function occupiedCount(rows: readonly BubbleRow[]): number {
  let n = 0;
  for (const row of rows) for (const c of row.cells) if (c) n++;
  return n;
}

export function createBubbleState(seed: number, config: ConfigBubble = {}): StateBubble {
  const cfg = normalizeConfigBubble(config);
  const rng = new Rng(seed >>> 0);
  const rows: BubbleRow[] = [];
  for (let r = 0; r < MAX_ROWS; r++) {
    const odd = r % 2 === 1;
    rows.push(r < INITIAL_ROWS ? fillRow(rng, odd, cfg.colors) : emptyRow(odd));
  }
  const current = pickColor(rng, cfg.colors);
  const next = pickColor(rng, cfg.colors);
  return {
    colors: cfg.colors,
    pushEvery: cfg.pushEvery,
    guide: cfg.guide,
    status: 'playing',
    rows,
    angleDeg: 0,
    current,
    next,
    flying: null,
    shotsSincePush: 0,
    shots: 0,
    score: 0,
    popped: 0,
    dropped: 0,
    elapsedMs: 0,
    rngState: rng.state,
  };
}

interface ResolveResult {
  state: StateBubble;
  events: EventBubble[];
}

/** Remove the connected same-colour component, then any bubbles cut off from the ceiling. */
function resolveAt(state: StateBubble, start: CellRef, events: EventBubble[]): StateBubble {
  const rows: BubbleRow[] = state.rows.map((r) => ({ odd: r.odd, cells: [...r.cells] }));
  const placedColor = rows[start.row]?.cells[start.col] ?? null;
  if (!placedColor) return state;

  // flood fill same-colour component
  const cluster: CellRef[] = [];
  const seen = new Set<string>();
  const queue: CellRef[] = [start];
  seen.add(`${start.row}:${start.col}`);
  while (queue.length > 0) {
    const cur = queue.shift() as CellRef;
    cluster.push(cur);
    for (const nb of neighborsOf(rows, cur.row, cur.col)) {
      const key = `${nb.row}:${nb.col}`;
      if (seen.has(key)) continue;
      if (rows[nb.row]?.cells[nb.col] !== placedColor) continue;
      seen.add(key);
      queue.push(nb);
    }
  }

  let next: StateBubble = state;
  let score = state.score;
  let popped = state.popped;
  let dropped = state.dropped;

  if (cluster.length >= MIN_MATCH) {
    for (const c of cluster) {
      const row = rows[c.row];
      if (row) (row.cells as (BubbleColor | null)[])[c.col] = null;
    }
    const gained = cluster.length * POP_POINTS + Math.max(0, cluster.length - MIN_MATCH) * EXTRA_POP_POINTS;
    score += gained;
    popped += cluster.length;
    events.push({ type: 'pop', count: cluster.length, gained, score });

    // floating bubbles: occupied cells not reachable from the ceiling row
    const reachable = new Set<string>();
    const q: CellRef[] = [];
    for (let c = 0; c < (rows[0]?.cells.length ?? 0); c++) {
      if (rows[0]?.cells[c]) {
        reachable.add(`0:${c}`);
        q.push({ row: 0, col: c });
      }
    }
    while (q.length > 0) {
      const cur = q.shift() as CellRef;
      for (const nb of neighborsOf(rows, cur.row, cur.col)) {
        const key = `${nb.row}:${nb.col}`;
        if (reachable.has(key)) continue;
        if (!rows[nb.row]?.cells[nb.col]) continue;
        reachable.add(key);
        q.push(nb);
      }
    }
    const floaters: CellRef[] = [];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      if (!row) continue;
      for (let c = 0; c < row.cells.length; c++) {
        if (row.cells[c] && !reachable.has(`${r}:${c}`)) floaters.push({ row: r, col: c });
      }
    }
    if (floaters.length > 0) {
      for (const f of floaters) {
        const row = rows[f.row];
        if (row) (row.cells as (BubbleColor | null)[])[f.col] = null;
      }
      const gainedDrop = floaters.length * DROP_POINTS;
      score += gainedDrop;
      dropped += floaters.length;
      events.push({ type: 'drop', count: floaters.length, gained: gainedDrop, score });
    }
  }

  next = { ...next, rows, score, popped, dropped };

  if (occupiedCount(rows) === 0) {
    next = { ...next, status: 'won' };
    events.push({ type: 'win', score });
    return next;
  }

  if (next.shotsSincePush >= next.pushEvery) {
    const topOdd = rows[0]?.odd ?? false;
    const pushRng = new Rng(next.rngState);
    const newTop = fillRow(pushRng, !topOdd, next.colors);
    const shifted = [newTop, ...rows.slice(0, -1)];
    const poppedRow = rows[rows.length - 1];
    const lost = Boolean(poppedRow && poppedRow.cells.some((c) => c !== null));
    next = { ...next, rows: shifted, shotsSincePush: 0, rngState: pushRng.state, ...(lost ? { status: 'lost' as const } : {}) };
    events.push({ type: 'push', lost });
    if (lost) events.push({ type: 'lose', score: next.score });
  }

  return next;
}

/** Snap the flying bubble into the closest legal empty cell and resolve the shot. */
function landFlying(state: StateBubble, events: EventBubble[]): StateBubble {
  const flying = state.flying;
  if (!flying) return state;
  const rows = state.rows;

  // Candidate cells: row 0, or any empty cell touching an occupied bubble.
  let best: CellRef | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    for (let c = 0; c < row.cells.length; c++) {
      if (row.cells[c] !== null) continue;
      const legal = r === 0 || neighborsOf(rows, r, c).some((nb) => rows[nb.row]?.cells[nb.col] != null);
      if (!legal) continue;
      const cx = cellCenterX(row.odd, c);
      const cy = rowCenterY(r);
      const d = (cx - flying.x) * (cx - flying.x) + (cy - flying.y) * (cy - flying.y);
      if (d < bestDist - 1e-9) {
        bestDist = d;
        best = { row: r, col: c };
      }
    }
  }
  if (!best) {
    // No legal cell at all — treat as a bottom-out loss.
    events.push({ type: 'push', lost: true });
    events.push({ type: 'lose', score: state.score });
    return { ...state, status: 'lost', flying: null };
  }

  const nextRows: BubbleRow[] = rows.map((row, idx) => {
    if (idx !== best!.row) return row;
    const cells = [...row.cells];
    cells[best!.col] = flying.color;
    return { odd: row.odd, cells };
  });

  events.push({ type: 'snap', row: best.row, col: best.col, color: flying.color });
  let next: StateBubble = {
    ...state,
    rows: nextRows,
    flying: null,
    shots: state.shots + 1,
    shotsSincePush: state.shotsSincePush + 1,
  };
  next = resolveAt(next, best, events);
  return next;
}

function advanceFlying(state: StateBubble, dtMs: number): ResolveResult {
  const events: EventBubble[] = [];
  let cur = state;
  let remaining = dtMs;
  while (remaining > 1e-6 && cur.flying) {
    const step = Math.min(SUBSTEP_MS, remaining);
    remaining -= step;
    const f = cur.flying as FlyingBubble;
    const dt = step / 1000;
    let x = f.x + f.vx * dt;
    let y = f.y + f.vy * dt;
    let vx = f.vx;
    let vy = f.vy;
    if (x - R < 0) {
      x = R;
      vx = Math.abs(vx);
    } else if (x + R > WORLD_W) {
      x = WORLD_W - R;
      vx = -Math.abs(vx);
    }
    let touch = false;
    if (y - R <= TOP) {
      y = TOP + R;
      touch = true;
    } else {
      const touchDist = 2 * R - 0.5;
      outer: for (let r = 0; r < cur.rows.length; r++) {
        const row = cur.rows[r];
        if (!row) continue;
        const cy = rowCenterY(r);
        if (Math.abs(cy - y) > 2 * R) continue;
        for (let c = 0; c < row.cells.length; c++) {
          if (row.cells[c] === null) continue;
          const cx = cellCenterX(row.odd, c);
          const dx = cx - x;
          const dy = cy - y;
          if (dx * dx + dy * dy < touchDist * touchDist) {
            touch = true;
            break outer;
          }
        }
      }
    }
    cur = { ...cur, flying: { ...f, x, y, vx, vy }, elapsedMs: cur.elapsedMs + step };
    if (touch) {
      cur = landFlying(cur, events);
      break;
    }
  }
  return { state: cur, events };
}

function invalid(state: StateBubble, reason: 'finished' | 'busy' | 'range'): StepResult<StateBubble, EventBubble> {
  return { state, events: [{ type: 'invalid', reason }] };
}

export const kernelBubble: GameKernel<StateBubble, CommandBubble, EventBubble, ConfigBubble> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(seed: number, config?: ConfigBubble): StateBubble {
    return createBubbleState(seed, config);
  },

  dispatch(state: StateBubble, cmd: CommandBubble): StepResult<StateBubble, EventBubble> {
    if (state.status !== 'playing') return invalid(state, 'finished');
    if (cmd.type === 'aim') {
      if (typeof cmd.deg !== 'number' || !Number.isFinite(cmd.deg)) return invalid(state, 'range');
      return { state: { ...state, angleDeg: clamp(cmd.deg, -MAX_ANGLE_DEG, MAX_ANGLE_DEG) }, events: [] };
    }
    if (cmd.type === 'shoot') {
      if (state.flying) return invalid(state, 'busy');
      const rng = new Rng(state.rngState);
      const rad = (state.angleDeg * Math.PI) / 180;
      const color = state.current;
      const flying: FlyingBubble = {
        x: SHOOTER_X + Math.sin(rad) * BARREL,
        y: SHOOTER_Y - Math.cos(rad) * BARREL,
        vx: Math.sin(rad) * SHOT_SPEED,
        vy: -Math.cos(rad) * SHOT_SPEED,
        color,
        r: R,
      };
      const nextColor = pickColor(rng, state.colors);
      return {
        state: {
          ...state,
          flying,
          current: state.next,
          next: nextColor,
          rngState: rng.state,
        },
        events: [{ type: 'shoot', color }],
      };
    }
    return invalid(state, 'range');
  },

  tick(state: StateBubble, dtMs: number): StepResult<StateBubble, EventBubble> {
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    if (state.status !== 'playing' || !state.flying) return { state, events: [] };
    const res = advanceFlying(state, Math.min(dtMs, 100));
    return { state: res.state, events: res.events };
  },

  isTerminal(state: StateBubble): boolean {
    return state.status === 'won' || state.status === 'lost';
  },

  score(state: StateBubble): number {
    return state.score;
  },

  checksum(state: StateBubble): string {
    const f = (n: number): string => n.toFixed(2);
    const sig = [
      'bub',
      state.colors,
      state.pushEvery,
      state.guide ? 1 : 0,
      state.status,
      state.angleDeg.toFixed(1),
      state.current,
      state.next,
      state.shotsSincePush,
      state.shots,
      state.score,
      state.popped,
      state.dropped,
      state.flying ? `${f(state.flying.x)}:${f(state.flying.y)}:${f(state.flying.vx)}:${f(state.flying.vy)}:${state.flying.color}` : '',
      state.rows.map((r) => `${r.odd ? 'o' : 'e'}:${r.cells.map((c) => (c ? c[0] : '.')).join('')}`).join('/'),
      state.rngState,
    ].join('|');
    return fnv1a(sig);
  },
};