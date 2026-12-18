export interface LoopHost {
  now(): number;
  requestFrame(cb: () => void): number;
  cancelFrame(id: number): void;
}

export function createBrowserHost(): LoopHost {
  return {
    now: () => performance.now(),
    requestFrame: (cb) => requestAnimationFrame(() => cb()),
    cancelFrame: (id) => cancelAnimationFrame(id),
  };
}

export interface LoopOptions {
  /** Fixed simulation step in ms. Default 1000/60. */
  fixedStepMs?: number;
  /** Longest frame delta accepted in ms; prevents a spiral of death after tab switches. Default 250. */
  maxFrameMs?: number;
  /** Max simulation steps per rendered frame. Default 8. */
  maxStepsPerFrame?: number;
}

export interface LoopHandlers {
  /** Deterministic simulation step. Never receives a variable dt. */
  update(dtMs: number): void;
  /** Called once per rendered frame with the interpolation remainder in [0, 1). */
  render?(alpha: number): void;
  onError?(error: unknown): void;
}

/**
 * Game loop with a fixed simulation step and a variable-rate render pass.
 * Real-time kernels advance in `update`; render-only effects (tweens, particles)
 * stay smooth because render is driven by the display refresh rate.
 */
export class GameLoop {
  private readonly fixedStepMs: number;
  private readonly maxFrameMs: number;
  private readonly maxStepsPerFrame: number;

  private accumulator = 0;
  private last = 0;
  private frameId: number | null = null;
  private _running = false;
  private _paused = false;

  constructor(
    private readonly handlers: LoopHandlers,
    options: LoopOptions = {},
    private readonly host: LoopHost = createBrowserHost(),
  ) {
    this.fixedStepMs = options.fixedStepMs ?? 1000 / 60;
    this.maxFrameMs = options.maxFrameMs ?? 250;
    this.maxStepsPerFrame = options.maxStepsPerFrame ?? 8;
  }

  get running(): boolean {
    return this._running;
  }

  get paused(): boolean {
    return this._paused;
  }

  start(): void {
    if (this._running) return;
    this._running = true;
    this._paused = false;
    this.accumulator = 0;
    this.last = this.host.now();
    this.frameId = this.host.requestFrame(this.onFrame);
  }

  stop(): void {
    if (!this._running) return;
    this._running = false;
    if (this.frameId !== null) {
      this.host.cancelFrame(this.frameId);
      this.frameId = null;
    }
  }

  pause(): void {
    if (this._running) this._paused = true;
  }

  resume(): void {
    if (this._running && this._paused) {
      this._paused = false;
      this.last = this.host.now();
    }
  }

  private readonly onFrame = (): void => {
    if (!this._running) return;
    this.frameId = this.host.requestFrame(this.onFrame);
    if (this._paused) {
      this.last = this.host.now();
      return;
    }
    const now = this.host.now();
    const elapsed = Math.max(0, now - this.last);
    this.last = now;
    try {
      this.advance(elapsed);
    } catch (error) {
      this.handlers.onError?.(error);
    }
  };

  /** Advance the loop manually. Used by tests, replays, and headless runners. */
  advance(elapsedMs: number): void {
    const dt = Math.min(Math.max(0, elapsedMs), this.maxFrameMs);
    this.accumulator += dt;

    let steps = 0;
    while (this.accumulator >= this.fixedStepMs && steps < this.maxStepsPerFrame) {
      this.handlers.update(this.fixedStepMs);
      this.accumulator -= this.fixedStepMs;
      steps++;
    }
    // Still behind after maxSteps: drop the excess rather than spiral.
    if (this.accumulator >= this.fixedStepMs) {
      this.accumulator = this.accumulator % this.fixedStepMs;
    }
    this.handlers.render?.(this.accumulator / this.fixedStepMs);
  }
}

/** Minimal document shape accepted by `bindVisibilityPause` (testable without DOM). */
export interface LoopVisibilityDocument {
  hidden?: boolean;
  visibilityState?: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface VisibilityPauseOptions {
  /** Called whenever the page becomes hidden / pagehide fires. */
  onHide?(): void;
  /** Called whenever the page becomes visible / pageshow fires. */
  onShow?(): void;
}

/**
 * Automatically pause a running loop when the page becomes hidden (tab switch,
 * app backgrounded) or `pagehide` fires, and resume it when visible again.
 * A loop the game paused manually is never auto-resumed. Time spent hidden is
 * never simulated: `GameLoop.resume()` resets its clock, so no catch-up spiral.
 * Returns a detach function.
 */
export function bindVisibilityPause(
  loop: GameLoop,
  doc: LoopVisibilityDocument | null = typeof document === 'undefined'
    ? null
    : (document as unknown as LoopVisibilityDocument),
  options: VisibilityPauseOptions = {},
): () => void {
  if (!doc) return () => {};
  let autoPaused = false;
  const isHidden = (): boolean => doc.hidden === true || doc.visibilityState === 'hidden';
  const hide = (): void => {
    if (loop.running && !loop.paused) {
      loop.pause();
      autoPaused = true;
    }
    options.onHide?.();
  };
  const show = (): void => {
    if (autoPaused) {
      autoPaused = false;
      if (loop.running) loop.resume();
    }
    options.onShow?.();
  };
  const onVisibility = (): void => {
    if (isHidden()) hide();
    else show();
  };
  const onPageHide = (): void => hide();
  const onPageShow = (): void => show();
  doc.addEventListener('visibilitychange', onVisibility);
  doc.addEventListener('pagehide', onPageHide);
  doc.addEventListener('pageshow', onPageShow);
  if (isHidden() && loop.running) hide();
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility);
    doc.removeEventListener('pagehide', onPageHide);
    doc.removeEventListener('pageshow', onPageShow);
  };
}