/**
 * VirtualStage — adapter-agnostic logical viewport for scene / action games.
 *
 * The game always works in a fixed logical coordinate space (e.g. 360×640 world
 * units). VirtualStage maps that space onto any CSS container without stretching,
 * using one of three modes:
 *
 *  - `contain`: the whole design rect is visible and centered; leftover space is
 *    letterboxed (the renderer fills it with background or leaves it empty).
 *  - `cover`: the design rect fills the container and is cropped equally on the
 *    overflowing axis; `visibleRect` tells you which part of the world is on screen.
 *  - `expand`: same scale as `contain`, but instead of bars the logical viewport
 *    grows beyond the design rect on the extra axis (`logicalViewport`), so a game
 *    can draw extended sky/ground/side scenery while keeping `designRect` (its
 *    HUD and critical playfield) centered and fully visible at (0,0)-(w,h).
 *
 * All modes expose `safeRect` (always inside `visibleRect`), DPR-capped backing
 * store sizing and an exact client↔logical pointer mapping.
 *
 * This module is pure math and has no DOM/Pixi imports. `observe()` and
 * `syncCanvas()` touch DOM APIs only when called from a browser.
 */

export type VirtualStageMode = 'contain' | 'cover' | 'expand';

export interface VirtualStageInset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface VirtualStageSpec {
  /** Design / world width in logical units. */
  logicalWidth: number;
  /** Design / world height in logical units. */
  logicalHeight: number;
  /** Fit strategy. Default `contain`. */
  mode?: VirtualStageMode;
  /**
   * Critical-UI margin in logical units, subtracted from the visible rect.
   * Partially supplied; missing sides are 0. Values are clamped so `safeRect`
   * never leaves `visibleRect`, even on tiny containers.
   */
  safeInset?: Partial<VirtualStageInset>;
  /** Upper bound for devicePixelRatio used for the canvas backing store. Default 3. */
  dprCap?: number;
}

export interface VirtualStageResizeInput {
  containerWidth: number;
  containerHeight: number;
  /** Raw window.devicePixelRatio. Default 1. */
  dpr?: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface VirtualStageSnapshot {
  readonly mode: VirtualStageMode;
  readonly containerWidth: number;
  readonly containerHeight: number;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  /** CSS pixels per logical unit (uniform on both axes — never stretched). */
  readonly scale: number;
  /** CSS-pixel offset of the logical origin (0,0) inside the container. */
  readonly offsetX: number;
  readonly offsetY: number;
  /** Raw DPR passed in (after sanitising). */
  readonly dpr: number;
  /** Effective DPR actually used for the backing store: min(dpr, dprCap). */
  readonly pixelRatio: number;
  /** Backing-store size in device pixels. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  /** The design rect in logical units: always (0,0)-(logicalWidth,logicalHeight). */
  readonly designRect: Rect;
  /** The part of the design rect that is visible on screen (cropped for `cover`). */
  readonly visibleRect: Rect;
  /** Critical-content safe frame in logical units; always inside `visibleRect`. */
  readonly safeRect: Rect;
  /**
   * Logical area that maps to the whole container.
   * `contain`/`cover`: same as `visibleRect`; `expand`: may extend past designRect.
   */
  readonly logicalViewport: Rect;
}

export interface VirtualStagePointer {
  readonly x: number;
  readonly y: number;
  /** True when the point lies inside `logicalViewport` (inside the container). */
  readonly insideViewport: boolean;
  /** True when the point lies inside the design rect (0..logicalWidth, 0..logicalHeight). */
  readonly insideDesign: boolean;
}

/**
 * Compact, JSON-serialisable description of the current mapping. Scene templates
 * publish it on their stage element as `data-vstage` so audit scripts can verify
 * the live logical viewport without importing game internals.
 */
export interface VirtualStageProbe {
  readonly mode: VirtualStageMode;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly pixelRatio: number;
  readonly visibleRect: Rect;
  readonly safeRect: Rect;
  readonly logicalViewport: Rect;
}

export interface HostOffset {
  left: number;
  top: number;
}

const MODES: readonly VirtualStageMode[] = ['contain', 'cover', 'expand'];
const EPS = 1e-6;

function positive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function nonNegative(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function insetRect(rect: Rect, inset: VirtualStageInset): Rect {
  const lr = inset.left + inset.right;
  const tb = inset.top + inset.bottom;
  // Shrink insets proportionally if they exceed the rect so safeRect stays valid.
  const kx = lr > rect.w && lr > 0 ? rect.w / lr : 1;
  const ky = tb > rect.h && tb > 0 ? rect.h / tb : 1;
  const left = inset.left * kx;
  const right = inset.right * kx;
  const top = inset.top * ky;
  const bottom = inset.bottom * ky;
  return {
    x: rect.x + left,
    y: rect.y + top,
    w: Math.max(0, rect.w - left - right),
    h: Math.max(0, rect.h - top - bottom),
  };
}

function normalizeSpec(spec: VirtualStageSpec): {
  logicalWidth: number;
  logicalHeight: number;
  mode: VirtualStageMode;
  safeInset: VirtualStageInset;
  dprCap: number;
} {
  if (!Number.isFinite(spec.logicalWidth) || spec.logicalWidth <= 0 || !Number.isFinite(spec.logicalHeight) || spec.logicalHeight <= 0) {
    throw new RangeError('VirtualStage: logicalWidth and logicalHeight must be positive finite numbers');
  }
  const mode = MODES.includes(spec.mode ?? 'contain') ? (spec.mode ?? 'contain') : 'contain';
  const dprCapRaw = spec.dprCap;
  const dprCap = typeof dprCapRaw === 'number' && Number.isFinite(dprCapRaw) && dprCapRaw >= 1 ? dprCapRaw : 3;
  return {
    logicalWidth: spec.logicalWidth,
    logicalHeight: spec.logicalHeight,
    mode,
    safeInset: {
      top: nonNegative(spec.safeInset?.top),
      right: nonNegative(spec.safeInset?.right),
      bottom: nonNegative(spec.safeInset?.bottom),
      left: nonNegative(spec.safeInset?.left),
    },
    dprCap,
  };
}

/**
 * Pure function: compute the viewport snapshot for a container size.
 * Never mutates inputs; safe to call on every resize / rotation frame.
 */
export function computeVirtualStage(spec: VirtualStageSpec, input: VirtualStageResizeInput): VirtualStageSnapshot {
  const { logicalWidth: lw, logicalHeight: lh, mode, safeInset, dprCap } = normalizeSpec(spec);
  const cw = positive(input.containerWidth, 1);
  const ch = positive(input.containerHeight, 1);
  const rawDpr = Number.isFinite(input.dpr) && (input.dpr as number) > 0 ? (input.dpr as number) : 1;
  const dpr = Math.min(4, Math.max(1, rawDpr));
  const pixelRatio = Math.min(dpr, dprCap);

  const designRect: Rect = { x: 0, y: 0, w: lw, h: lh };
  const containScale = Math.min(cw / lw, ch / lh);

  let scale: number;
  let offsetX: number;
  let offsetY: number;
  let visibleRect: Rect;
  let logicalViewport: Rect;

  if (mode === 'cover') {
    scale = Math.max(cw / lw, ch / lh);
    offsetX = (cw - lw * scale) / 2;
    offsetY = (ch - lh * scale) / 2;
    const visW = Math.min(lw, cw / scale);
    const visH = Math.min(lh, ch / scale);
    visibleRect = { x: (lw - visW) / 2, y: (lh - visH) / 2, w: visW, h: visH };
    logicalViewport = visibleRect;
  } else if (mode === 'expand') {
    scale = containScale;
    offsetX = (cw - lw * scale) / 2;
    offsetY = (ch - lh * scale) / 2;
    const padX = Math.max(0, (cw / scale - lw) / 2);
    const padY = Math.max(0, (ch / scale - lh) / 2);
    visibleRect = designRect;
    logicalViewport = { x: -padX, y: -padY, w: lw + padX * 2, h: lh + padY * 2 };
  } else {
    scale = containScale;
    offsetX = (cw - lw * scale) / 2;
    offsetY = (ch - lh * scale) / 2;
    visibleRect = designRect;
    logicalViewport = designRect;
  }

  const safeRect = insetRect(visibleRect, safeInset);

  return {
    mode,
    containerWidth: cw,
    containerHeight: ch,
    logicalWidth: lw,
    logicalHeight: lh,
    scale,
    offsetX,
    offsetY,
    dpr,
    pixelRatio,
    canvasWidth: Math.max(1, Math.round(cw * pixelRatio)),
    canvasHeight: Math.max(1, Math.round(ch * pixelRatio)),
    designRect,
    visibleRect,
    safeRect,
    logicalViewport,
  };
}

/** Map a logical point to CSS pixels inside the container (container-relative). */
export function logicalToLocal(snapshot: VirtualStageSnapshot, x: number, y: number): Point {
  return { x: snapshot.offsetX + x * snapshot.scale, y: snapshot.offsetY + y * snapshot.scale };
}

/** Map a client (viewport) point to logical coordinates using the container's screen offset. */
export function clientToLogical(
  snapshot: VirtualStageSnapshot,
  clientX: number,
  clientY: number,
  host: HostOffset,
): VirtualStagePointer {
  const x = (clientX - host.left - snapshot.offsetX) / snapshot.scale;
  const y = (clientY - host.top - snapshot.offsetY) / snapshot.scale;
  const v = snapshot.logicalViewport;
  const insideViewport = x >= v.x - EPS && x <= v.x + v.w + EPS && y >= v.y - EPS && y <= v.y + v.h + EPS;
  const insideDesign = x >= -EPS && x <= snapshot.logicalWidth + EPS && y >= -EPS && y <= snapshot.logicalHeight + EPS;
  return { x, y, insideViewport, insideDesign };
}

/**
 * Stateful helper around `computeVirtualStage`. Keeps the latest snapshot for a
 * host element and exposes DOM/Canvas/Pixi adapters.
 */
export class VirtualStage {
  private readonly spec: VirtualStageSpec;
  private current: VirtualStageSnapshot;

  constructor(spec: VirtualStageSpec) {
    normalizeSpec(spec); // validate eagerly
    this.spec = { ...spec, safeInset: spec.safeInset ? { ...spec.safeInset } : undefined };
    this.current = computeVirtualStage(this.spec, { containerWidth: 1, containerHeight: 1, dpr: 1 });
  }

  get snapshot(): VirtualStageSnapshot {
    return this.current;
  }

  /** Recompute for a new container size / DPR. Returns the new snapshot. */
  resize(containerWidth: number, containerHeight: number, dpr = 1): VirtualStageSnapshot {
    this.current = computeVirtualStage(this.spec, { containerWidth, containerHeight, dpr });
    return this.current;
  }

  /** Logical point → CSS pixels relative to the container. */
  logicalToLocal(x: number, y: number): Point {
    return logicalToLocal(this.current, x, y);
  }

  /** Client (viewport) point → logical coordinates. */
  clientToLogical(clientX: number, clientY: number, host: HostOffset): VirtualStagePointer {
    return clientToLogical(this.current, clientX, clientY, host);
  }

  /** World transform for Canvas2D/Pixi: CSS px = offset + logical * scale. */
  worldTransform(): { scale: number; x: number; y: number } {
    return { scale: this.current.scale, x: this.current.offsetX, y: this.current.offsetY };
  }

  /** JSON-serialisable snapshot for the `data-vstage` audit hook. */
  probe(): VirtualStageProbe {
    const s = this.current;
    return {
      mode: s.mode,
      logicalWidth: s.logicalWidth,
      logicalHeight: s.logicalHeight,
      scale: s.scale,
      offsetX: s.offsetX,
      offsetY: s.offsetY,
      canvasWidth: s.canvasWidth,
      canvasHeight: s.canvasHeight,
      pixelRatio: s.pixelRatio,
      visibleRect: s.visibleRect,
      safeRect: s.safeRect,
      logicalViewport: s.logicalViewport,
    };
  }

  /** Apply the logical→backing-store transform to a Canvas 2D context (including DPR). */
  applyCanvasTransform(ctx: CanvasRenderingContext2D): void {
    const s = this.current;
    const k = s.scale * s.pixelRatio;
    ctx.setTransform(k, 0, 0, k, s.offsetX * s.pixelRatio, s.offsetY * s.pixelRatio);
  }

  /** Resize a canvas backing store to the snapshot's DPR-capped pixel size. */
  syncCanvas(canvas: HTMLCanvasElement): boolean {
    const { canvasWidth, canvasHeight } = this.current;
    if (canvas.width === canvasWidth && canvas.height === canvasHeight) return false;
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    return true;
  }

  /**
   * Watch a host element's CSS box and devicePixelRatio. Calls `onChange` with
   * the initial snapshot immediately, then on every resize / rotation / DPR
   * change. Returns an unsubscribe function.
   */
  observe(host: HTMLElement, onChange: (snapshot: VirtualStageSnapshot) => void): () => void {
    const update = (): void => {
      const rect = host.getBoundingClientRect();
      const dpr = typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) ? window.devicePixelRatio : 1;
      onChange(this.resize(rect.width, rect.height, dpr));
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(host);
    const onWindowResize = (): void => update();
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize);
    vv?.addEventListener('resize', onWindowResize);
    return () => {
      ro?.disconnect();
      if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowResize);
      vv?.removeEventListener('resize', onWindowResize);
    };
  }
}