// @games/grid-ui — zero-dependency DOM interaction layer for mobile grid / board
// templates (0.16.0). Pure helpers (direction mapping, cell keys) stay free of
// DOM access so they can be unit-tested in Node; the DOM helpers only touch
// `document` inside functions and are covered by the browser audit + e2e.

export type GridDir = 'up' | 'down' | 'left' | 'right';

export const DIR_VECTORS: Record<GridDir, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  right: { dr: 0, dc: 1 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
};

/** Map an arrow key or WASD key (case-insensitive) to a grid direction. */
export function directionFromKey(key: string): GridDir | null {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      return 'up';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'down';
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'left';
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'right';
    default:
      return null;
  }
}

/**
 * Map a pointer swipe delta to one of four grid directions. Returns null when
 * the gesture is shorter than `threshold` (default 18 CSS px).
 */
export function directionFromSwipe(dx: number, dy: number, threshold = 18): GridDir | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < Math.max(1, threshold)) return null;
  if (ax >= ay) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function parseCellKey(key: string): { r: number; c: number } | null {
  const m = /^(-?\d+),(-?\d+)$/.exec(key);
  if (!m) return null;
  return { r: Number(m[1]), c: Number(m[2]) };
}

/** Compose a base class with truthy flag classes in one assignment. */
export function setClasses(el: Element, base: string, flags: Record<string, boolean>): void {
  let out = base;
  for (const name of Object.keys(flags)) {
    if (flags[name]) out += ` ${name}`;
  }
  el.className = out;
}

/** Set `--rows` and `--cols` custom properties consumed by grid CSS templates. */
export function setGridVars(el: HTMLElement, rows: number, cols: number): void {
  el.style.setProperty('--rows', String(Math.max(1, Math.floor(rows))));
  el.style.setProperty('--cols', String(Math.max(1, Math.floor(cols))));
}

export interface GridBuildOptions {
  /** When false, skips `data-r` / `data-c` attributes. Default true. */
  dataset?: boolean;
}

/**
 * Build a row-major grid of elements inside `host` (host is cleared first) and
 * stamp every created element with `data-r` / `data-c`. `make` may return null
 * to leave a hole without occupying a grid slot; use a styled placeholder
 * element when a visual cell is still required.
 */
export function buildGrid<T extends HTMLElement>(
  host: HTMLElement,
  rows: number,
  cols: number,
  make: (r: number, c: number) => T | null,
  opts: GridBuildOptions = {},
): (T | null)[][] {
  const h = Math.max(0, Math.floor(rows));
  const w = Math.max(0, Math.floor(cols));
  const withData = opts.dataset !== false;
  const out: (T | null)[][] = [];
  const frag = document.createDocumentFragment();
  host.replaceChildren();
  for (let r = 0; r < h; r++) {
    const row: (T | null)[] = [];
    for (let c = 0; c < w; c++) {
      const el = make(r, c);
      if (el) {
        if (withData) {
          el.dataset.r = String(r);
          el.dataset.c = String(c);
        }
        frag.append(el);
      }
      row.push(el);
    }
    out.push(row);
  }
  host.append(frag);
  return out;
}

export interface ButtonGridOptions {
  className: string;
  /** `rc` stamps data-r/data-c (default); `index` stamps data-i = r * cols + c. */
  dataset?: 'rc' | 'index';
  /** Optional accessible label builder. */
  label?: (r: number, c: number) => string;
}

/** Build a grid of `<button type="button">` cells. */
export function buildButtonGrid(
  host: HTMLElement,
  rows: number,
  cols: number,
  opts: ButtonGridOptions,
): HTMLButtonElement[][] {
  const mode = opts.dataset ?? 'rc';
  const grid = buildGrid<HTMLButtonElement>(host, rows, cols, (r, c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = opts.className;
    if (mode === 'index') b.dataset.i = String(r * cols + c);
    if (opts.label) b.setAttribute('aria-label', opts.label(r, c));
    return b;
  });
  // buildGrid wrote data-r/data-c; index mode keeps them too (harmless) and
  // adds data-i above.
  return grid as HTMLButtonElement[][];
}

export interface CellHit {
  el: HTMLElement;
  r: number;
  c: number;
  i: number;
}

/** Resolve the closest grid cell matching `selector` from an event target. */
export function cellHitFromEvent(host: HTMLElement, selector: string, event: Event): CellHit | null {
  const target = event.target as Element | null;
  const el = target?.closest?.(selector) as HTMLElement | null;
  if (!el || !host.contains(el)) return null;
  const r = Number(el.dataset.r);
  const c = Number(el.dataset.c);
  const iRaw = el.dataset.i;
  const i = iRaw !== undefined ? Number(iRaw) : r * 1000 + c;
  return { el, r, c, i };
}

/** Delegate clicks on grid cells created by buildGrid / buildButtonGrid. */
export function bindGridClicks(
  host: HTMLElement,
  selector: string,
  handler: (hit: CellHit, event: MouseEvent) => void,
): () => void {
  const listener = (event: MouseEvent): void => {
    const hit = cellHitFromEvent(host, selector, event);
    if (hit) handler(hit, event);
  };
  host.addEventListener('click', listener);
  return () => host.removeEventListener('click', listener);
}

/** Find the grid cell currently under a viewport point (for drag-painting). */
export function cellFromPoint(x: number, y: number, host: HTMLElement, selector = '[data-r][data-c]'): CellHit | null {
  if (typeof document === 'undefined' || typeof document.elementFromPoint !== 'function') return null;
  const raw = document.elementFromPoint(x, y);
  const el = raw?.closest?.(selector) as HTMLElement | null;
  if (!el || !host.contains(el)) return null;
  const r = Number(el.dataset.r);
  const c = Number(el.dataset.c);
  return { el, r, c, i: r * 1000 + c };
}

export interface DirectionalInputOptions {
  /** Element that receives swipe gestures (pointerdown/up/cancel). */
  swipeTarget?: HTMLElement | null;
  /** Optional on-screen D-pad buttons. */
  pad?: Partial<Record<GridDir, HTMLElement | null>>;
  /** Window keydown listener target; defaults to window when undefined in browser. */
  keyTarget?: Window | HTMLElement | null;
  /** When true, input is ignored (dialogs open, game over, AI turn…). */
  isBlocked?: () => boolean;
  /** Minimum swipe distance in px; default 18. */
  threshold?: number;
  onDir: (dir: GridDir) => void;
}

/**
 * Bind the standard mobile grid control set: arrow keys + WASD, swipe gestures
 * and an optional on-screen D-pad. Returns a disposer that removes every
 * listener. Keyboard events are preventDefault-ed while handled.
 */
export function bindDirectionalInput(opts: DirectionalInputOptions): () => void {
  const { swipeTarget, pad, isBlocked, onDir } = opts;
  const threshold = opts.threshold ?? 18;
  const cleanups: (() => void)[] = [];
  const blocked = (): boolean => (isBlocked ? isBlocked() : false);

  if (swipeTarget) {
    let swipe: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent): void => {
      if (blocked()) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent): void => {
      if (!swipe || swipe.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (blocked()) return;
      const dir = directionFromSwipe(dx, dy, threshold);
      if (dir) onDir(dir);
    };
    const cancel = (): void => {
      swipe = null;
    };
    swipeTarget.addEventListener('pointerdown', down);
    swipeTarget.addEventListener('pointerup', up);
    swipeTarget.addEventListener('pointercancel', cancel);
    cleanups.push(() => {
      swipeTarget.removeEventListener('pointerdown', down);
      swipeTarget.removeEventListener('pointerup', up);
      swipeTarget.removeEventListener('pointercancel', cancel);
    });
  }

  if (pad) {
    for (const dir of Object.keys(pad) as GridDir[]) {
      const el = pad[dir];
      if (!el) continue;
      const click = (): void => {
        if (blocked()) return;
        onDir(dir);
      };
      el.addEventListener('click', click);
      cleanups.push(() => el.removeEventListener('click', click));
    }
  }

  const keyHost: Window | HTMLElement | null =
    opts.keyTarget !== undefined ? opts.keyTarget : typeof window === 'undefined' ? null : window;
  if (keyHost) {
    const keydown = (ev: Event): void => {
      const e = ev as KeyboardEvent;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const dir = directionFromKey(e.key);
      if (!dir) return;
      if (blocked()) return;
      e.preventDefault();
      onDir(dir);
    };
    keyHost.addEventListener('keydown', keydown);
    cleanups.push(() => keyHost.removeEventListener('keydown', keydown));
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}