/**
 * @games/timing — shared timing, judgement and rhythm foundation for timing-based templates.
 *
 * Pure math (window judgement, triangle-wave meters, combo scoring, lane mapping,
 * note frequencies), Canvas 2D meter/ring helpers and a small DOM press binder.
 * No runtime dependencies and no DOM access at module load, so kernels and Node tests
 * can import the math safely.
 */

export type TimingGrade = 'perfect' | 'good' | 'ok' | 'miss';

export interface TimingWindows {
  /** Absolute offset (ms) at or below which a hit is perfect. */
  perfect: number;
  /** Absolute offset (ms) at or below which a hit is good. */
  good: number;
  /** Absolute offset (ms) at or below which a hit is ok; beyond is a miss. */
  ok: number;
}

export const DEFAULT_WINDOWS: TimingWindows = { perfect: 55, good: 110, ok: 170 };

export const GRADE_ORDER: readonly TimingGrade[] = ['miss', 'ok', 'good', 'perfect'];

export const GRADE_LABEL: Record<TimingGrade, string> = {
  perfect: '完美',
  good: '不错',
  ok: '还行',
  miss: '错过',
};

export const GRADE_MULTIPLIER: Record<TimingGrade, number> = {
  perfect: 1,
  good: 0.72,
  ok: 0.42,
  miss: 0,
};

export interface ZoneSpec {
  /** Centre of the target zone in 0..1 meter space. */
  center: number;
  /** Half-width of the whole (ok) zone in 0..1 meter space. */
  halfWidth: number;
  /** Half-width of the perfect core; defaults to 22% of halfWidth. */
  perfectHalf?: number;
  /** Half-width of the good band; defaults to 52% of halfWidth. */
  goodHalf?: number;
}

export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/** Triangle wave 0→1→0 over one period. Handles negative and zero periods safely. */
export function cycle01(elapsedMs: number, periodMs: number, phase01 = 0): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(periodMs) || periodMs <= 0) return 0;
  const phase = (((elapsedMs / periodMs + phase01) % 1) + 1) % 1;
  return phase <= 0.5 ? phase * 2 : 2 - phase * 2;
}

/** Linear ramp 0→1 while holding, clamped; returns 0 for non-positive durations. */
export function chargePower(holdMs: number, fullMs = 1000): number {
  if (!Number.isFinite(holdMs) || !Number.isFinite(fullMs) || fullMs <= 0) return 0;
  return clamp01(holdMs / fullMs);
}

/** Signed distance from the ideal meter position, always ≥ 0 when taking abs. */
export function positionError(position: number, ideal = 0.5): number {
  return Math.abs(clamp01(position) - clamp01(ideal));
}

/** 1 at the ideal position, falling linearly to 0 at the meter edge. */
export function accuracyAt(position: number, ideal = 0.5): number {
  return clamp01(1 - positionError(position, ideal) * 2);
}

/** Judges a tap offset in milliseconds against a window table. */
export function judgeOffset(offsetMs: number, windows: TimingWindows = DEFAULT_WINDOWS): TimingGrade {
  const d = Math.abs(Number.isFinite(offsetMs) ? offsetMs : Number.POSITIVE_INFINITY);
  if (d <= windows.perfect) return 'perfect';
  if (d <= windows.good) return 'good';
  if (d <= windows.ok) return 'ok';
  return 'miss';
}

/** Judges a meter position against a zone. */
export function judgePosition(position: number, zone: ZoneSpec): TimingGrade {
  const p = clamp01(position);
  const c = clamp01(zone.center);
  const half = Math.max(0, zone.halfWidth);
  if (half <= 0) return 'miss';
  const d = Math.abs(p - c);
  if (d > half + 1e-9) return 'miss';
  const perfectHalf = Math.max(0, Math.min(half, zone.perfectHalf ?? half * 0.22));
  const goodHalf = Math.max(perfectHalf, Math.min(half, zone.goodHalf ?? half * 0.52));
  if (d <= perfectHalf + 1e-9) return 'perfect';
  if (d <= goodHalf + 1e-9) return 'good';
  return 'ok';
}

/** Converts a judgement to a 0..1 quality score (useful for launch power or throw distance). */
export function gradeQuality(grade: TimingGrade): number {
  switch (grade) {
    case 'perfect':
      return 1;
    case 'good':
      return 0.72;
    case 'ok':
      return 0.42;
    default:
      return 0;
  }
}

export interface ComboState {
  combo: number;
  best: number;
  total: number;
}

export function createCombo(initial?: Partial<ComboState>): ComboState {
  return {
    combo: Math.max(0, Math.floor(initial?.combo ?? 0)),
    best: Math.max(0, Math.floor(initial?.best ?? 0)),
    total: Math.max(0, Number(initial?.total ?? 0)),
  };
}

/** +0.5× per every three consecutive hits, capped at `cap` (default 4×). */
export function comboMultiplier(combo: number, cap = 4): number {
  const safeCap = Math.max(1, cap);
  const streak = Math.max(0, Math.floor(combo));
  return Math.min(safeCap, 1 + Math.floor(streak / 3) * 0.5);
}

export interface ComboResult {
  state: ComboState;
  gained: number;
  multiplier: number;
}

/** Applies a grade to a combo state: non-miss builds the streak, miss resets it. */
export function applyGrade(state: ComboState, grade: TimingGrade, basePoints: number): ComboResult {
  const base = Math.max(0, Number.isFinite(basePoints) ? basePoints : 0);
  if (grade === 'miss') {
    return { state: { ...state, combo: 0 }, gained: 0, multiplier: 1 };
  }
  const combo = state.combo + 1;
  const best = Math.max(state.best, combo);
  const multiplier = comboMultiplier(combo);
  const gained = Math.round(base * GRADE_MULTIPLIER[grade] * multiplier);
  return { state: { combo, best, total: state.total + gained }, gained, multiplier };
}

/** Maps a pointer X inside a padded bar to a lane index (or -1 outside). */
export function laneFromX(x: number, width: number, lanes: number, pad = 0): number {
  const n = Math.max(1, Math.floor(lanes));
  if (!Number.isFinite(x) || !Number.isFinite(width) || width <= 0) return -1;
  const left = pad;
  const usable = width - pad * 2;
  if (usable <= 0 || x < left || x > left + usable) return -1;
  return Math.max(0, Math.min(n - 1, Math.floor(((x - left) / usable) * n)));
}

/** Maps a keyboard key to a lane: A S D F (4 lanes) or ArrowLeft/Down/Up/Right; null otherwise. */
export function laneFromKey(key: string, lanes = 4): number | null {
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (lanes === 4) {
    const idx = ['a', 's', 'd', 'f'].indexOf(k);
    if (idx >= 0) return idx;
  }
  if (lanes === 3) {
    const idx = ['a', 's', 'd'].indexOf(k);
    if (idx >= 0) return idx;
  }
  const arrows = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
  const arrowIdx = arrows.indexOf(k);
  if (arrowIdx >= 0 && arrowIdx < lanes) return arrowIdx;
  if (lanes === 4 && k === 'j') return 1;
  if (lanes === 4 && k === 'k') return 2;
  return null;
}

/** Equal-temperament frequency for a semitone offset from `baseFreq` (default middle C). */
export function semitoneFreq(semitone: number, baseFreq = 261.6256): number {
  const s = Number.isFinite(semitone) ? semitone : 0;
  return clamp(baseFreq * Math.pow(2, s / 12), 20, 12000);
}

/** Maps a scale degree (0-based, may wrap octaves) onto a semitone offset. */
export function scaleSemitone(degree: number, scale: readonly number[]): number {
  if (scale.length === 0) return 0;
  const d = Math.floor(Number.isFinite(degree) ? degree : 0);
  const octave = Math.floor(d / scale.length);
  const idx = ((d % scale.length) + scale.length) % scale.length;
  return (scale[idx] as number) + octave * 12;
}

/** Musical helpers used by rhythm templates: original pentatonic scale (no copyrighted melody). */
export const PENTATONIC_MAJOR: readonly number[] = [0, 2, 4, 7, 9];

export interface MeterPalette {
  track: string;
  trackLine?: string;
  zone: string;
  good?: string;
  perfect: string;
  marker: string;
  markerOutline?: string;
  text?: string;
}

export interface MeterDrawOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Current marker position 0..1. */
  position: number;
  zone: ZoneSpec;
  colors: MeterPalette;
  /** Optional label drawn above the marker (e.g. "完美" / "不错"). */
  gradeLabel?: string;
}

/** Draws a horizontal timing meter with ok / good / perfect bands and a marker. */
export function drawTimingMeter(ctx: CanvasRenderingContext2D, opts: MeterDrawOptions): void {
  const { x, y, w, h, zone, colors } = opts;
  const pos = clamp01(opts.position);
  const r = Math.min(h / 2, 8);
  const px = (v: number): number => x + clamp01(v) * w;
  const band = (center: number, half: number, color: string): void => {
    const a = px(center - half);
    const b = px(center + half);
    if (b <= a) return;
    ctx.fillStyle = color;
    ctx.fillRect(a, y, b - a, h);
  };

  ctx.save();
  // Track.
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = colors.track;
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  band(zone.center, zone.halfWidth, colors.zone);
  band(zone.center, zone.goodHalf ?? zone.halfWidth * 0.52, colors.good ?? colors.perfect);
  band(zone.center, zone.perfectHalf ?? zone.halfWidth * 0.22, colors.perfect);
  ctx.restore();

  // Track outline.
  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = colors.trackLine ?? 'rgba(0,0,0,0.18)';
  ctx.stroke();

  // Centre tick.
  ctx.strokeStyle = colors.text ?? colors.marker;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px(zone.center), y + 2);
  ctx.lineTo(px(zone.center), y + h - 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Marker.
  const mx = px(pos);
  const mh = h + 8;
  ctx.fillStyle = colors.markerOutline ?? 'rgba(0,0,0,0.35)';
  roundRectPath(ctx, mx - 4.5, y - 4, 9, mh, 4.5);
  ctx.fill();
  ctx.fillStyle = colors.marker;
  roundRectPath(ctx, mx - 3, y - 2.5, 6, mh - 3, 3);
  ctx.fill();

  if (opts.gradeLabel) {
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(opts.gradeLabel, mx, y - 7);
    ctx.fillStyle = colors.marker;
    ctx.fillText(opts.gradeLabel, mx, y - 7);
  }
  ctx.restore();
}

/** Draws an auto-shrinking timing ring; `progress` 0 (large) → 1 (target radius). */
export function drawTimingRing(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    radius: number;
    progress: number;
    color: string;
    trackColor?: string;
    lineWidth?: number;
  },
): void {
  const p = clamp01(opts.progress);
  const r = opts.radius * (1.7 - 0.7 * p);
  ctx.save();
  ctx.beginPath();
  ctx.arc(opts.x, opts.y, opts.radius, 0, Math.PI * 2);
  ctx.lineWidth = opts.lineWidth ?? 2;
  ctx.strokeStyle = opts.trackColor ?? 'rgba(255,255,255,0.28)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(opts.x, opts.y, r, 0, Math.PI * 2);
  ctx.lineWidth = (opts.lineWidth ?? 2) + 1.5;
  ctx.strokeStyle = opts.color;
  ctx.globalAlpha = 0.9;
  ctx.stroke();
  ctx.restore();
}

export interface TimingInputHandlers {
  onPress(x: number, y: number): void;
  onRelease?(x: number, y: number): void;
  onCancel?(): void;
}

/**
 * Binds press/release on an element for pointer + Space/Enter (keyboard auto-repeat filtered).
 * Returns an unbind function. Safe in non-DOM environments when not called.
 */
export function bindTimingInput(el: HTMLElement, handlers: TimingInputHandlers): () => void {
  let down = false;
  const local = (e: PointerEvent): { x: number; y: number } => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onDown = (e: PointerEvent): void => {
    if (e.button !== undefined && e.button !== 0) return;
    down = true;
    const p = local(e);
    handlers.onPress(p.x, p.y);
  };
  const onUp = (e: PointerEvent): void => {
    if (!down) return;
    down = false;
    const p = local(e);
    handlers.onRelease?.(p.x, p.y);
  };
  const onCancel = (): void => {
    if (!down) return;
    down = false;
    handlers.onCancel?.();
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      down = true;
      handlers.onPress(-1, -1);
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (!down) return;
    if (e.key === ' ' || e.key === 'Enter') {
      down = false;
      handlers.onRelease?.(-1, -1);
    }
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  el.addEventListener('pointerleave', onCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('pointerleave', onCancel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}