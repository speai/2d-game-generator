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

// ---------------------------------------------------------------------------
// Rhythm chart / accuracy / rank extensions (0.29.0)
// Shared by `rhythm-tap` (4-lane tap + hold) and `arcade-boxer` (reaction cues).
// Pure, deterministic, no DOM and no third-party dependencies.
// ---------------------------------------------------------------------------

export type RhythmRank = 'S' | 'A' | 'B' | 'C';

export type RhythmNoteKind = 'tap' | 'hold';

export interface RhythmNote {
  id: number;
  lane: number;
  /** Absolute chart time (ms from chart start, including lead-in). */
  atMs: number;
  kind: RhythmNoteKind;
  /** 0 for tap notes; hold duration in ms for hold notes. */
  durationMs: number;
}

export interface RhythmChart {
  bpm: number;
  lanes: number;
  bars: number;
  leadInMs: number;
  /** Time at which the chart can be considered finished (includes tail). */
  durationMs: number;
  seed: number;
  notes: RhythmNote[];
}

export interface RhythmChartSpec {
  bpm?: number;
  bars?: number;
  lanes?: number;
  /** 0.15..1; controls how many eighth-note slots receive notes. */
  density?: number;
  /** 0..0.5; chance that an eligible beat becomes a hold note. */
  holdChance?: number;
  /** 0..0.35; chance that an eligible tap gets a simultaneous second-lane chord. Default 0 keeps older charts identical. */
  chordChance?: number;
  leadInMs?: number;
  tailMs?: number;
  seed?: number;
}

export interface RhythmJudgement {
  grade: TimingGrade;
  offsetMs: number;
  quality: number;
}

function rhythmRand(seed: number): { value: number; state: number } {
  const state = (seed + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state };
}

/**
 * Builds a deterministic original chart (no copyrighted melodies) from a seed.
 * One note per chosen eighth-note slot; strong beats anchor each bar, holds
 * occupy one beat and reserve their lane. Same spec → same notes on every device.
 */
export function buildRhythmChart(spec: RhythmChartSpec = {}): RhythmChart {
  const bpm = clamp(Number.isFinite(spec.bpm) ? (spec.bpm as number) : 96, 50, 220);
  const lanes = clamp(Math.floor(Number.isFinite(spec.lanes) ? (spec.lanes as number) : 4), 2, 6);
  const bars = clamp(Math.floor(Number.isFinite(spec.bars) ? (spec.bars as number) : 8), 2, 48);
  const density = clamp(Number.isFinite(spec.density) ? (spec.density as number) : 0.6, 0.15, 1);
  const holdChance = clamp(Number.isFinite(spec.holdChance) ? (spec.holdChance as number) : 0.12, 0, 0.5);
  const chordChance = clamp(Number.isFinite(spec.chordChance) ? (spec.chordChance as number) : 0, 0, 0.35);
  const leadInMs = clamp(Number.isFinite(spec.leadInMs) ? (spec.leadInMs as number) : 2400, 600, 8000);
  const tailMs = clamp(Number.isFinite(spec.tailMs) ? (spec.tailMs as number) : 1400, 300, 5000);
  const seed = (Number.isFinite(spec.seed) ? Math.floor(spec.seed as number) : 1) >>> 0;
  const beatMs = 60000 / bpm;
  const stepMs = beatMs / 2;
  const totalSteps = bars * 8;
  const originMs = leadInMs + 600;
  let rng = { value: 0, state: seed };
  const notes: RhythmNote[] = [];
  const busyUntil = new Array<number>(lanes).fill(0);
  let prevLane = -1;
  let id = 1;

  const next = (): number => {
    const r = rhythmRand(rng.state);
    rng = r;
    return r.value;
  };

  for (let step = 0; step < totalSteps; step += 1) {
    const strong = step % 8 === 0;
    const beat = step % 4 === 0;
    const even = step % 2 === 0;
    let chance: number;
    if (strong) chance = 1;
    else if (beat) chance = 0.78 + density * 0.22;
    else if (even) chance = 0.28 + density * 0.6;
    else chance = Math.max(0, density - 0.42) * 0.85;
    if (next() >= chance) continue;

    const atMs = originMs + step * stepMs;
    const free = [] as number[];
    for (let lane = 0; lane < lanes; lane += 1) {
      if (busyUntil[lane]! <= atMs) free.push(lane);
    }
    if (free.length === 0) continue;
    let pool = free;
    if (free.length > 1 && prevLane >= 0) pool = free.filter((lane) => lane !== prevLane);
    const lane = pool[Math.min(pool.length - 1, Math.floor(next() * pool.length))] ?? free[0]!;

    const canHold = even && atMs + beatMs + 120 <= originMs + totalSteps * stepMs + 400;
    const wantHold = canHold && next() < holdChance * (density >= 0.7 ? 1 : 0.72);
    if (wantHold) {
      notes.push({ id: id++, lane, atMs, kind: 'hold', durationMs: beatMs });
      busyUntil[lane] = atMs + beatMs + 120;
    } else {
      notes.push({ id: id++, lane, atMs, kind: 'tap', durationMs: 0 });
      busyUntil[lane] = atMs + Math.min(90, stepMs * 0.5);
      // Optional second-lane chord. Only rolls the RNG when chordChance > 0, so
      // charts built with the default spec stay byte-for-byte identical to older builds.
      if (chordChance > 0 && beat && free.length > 1 && next() < chordChance) {
        let chordPool = free.filter((l) => l !== lane);
        if (chordPool.length > 1 && prevLane >= 0) {
          const noPrev = chordPool.filter((l) => l !== prevLane);
          if (noPrev.length > 0) chordPool = noPrev;
        }
        const chordLane = chordPool[Math.min(chordPool.length - 1, Math.floor(next() * chordPool.length))] ?? chordPool[0]!;
        notes.push({ id: id++, lane: chordLane, atMs, kind: 'tap', durationMs: 0 });
        busyUntil[chordLane] = atMs + Math.min(90, stepMs * 0.5);
      }
    }
    prevLane = lane;
  }

  // Guarantee at least one note even for tiny custom specs.
  if (notes.length === 0) notes.push({ id: id++, lane: 0, atMs: originMs, kind: 'tap', durationMs: 0 });
  const durationMs = originMs + totalSteps * stepMs + tailMs;
  return { bpm, lanes, bars, leadInMs, durationMs, seed, notes };
}

/** Absolute time (ms) when the final note (including a hold) ends. */
export function chartEndMs(notes: readonly RhythmNote[]): number {
  let max = 0;
  for (const n of notes) {
    const end = n.atMs + (n.kind === 'hold' ? Math.max(0, n.durationMs) : 0);
    if (end > max) max = end;
  }
  return max;
}

/** Judges a tap at `nowMs` against a target note time. Non-finite offsets miss. */
export function judgeTap(nowMs: number, targetMs: number, windows: TimingWindows = DEFAULT_WINDOWS): RhythmJudgement {
  const offsetMs = Number.isFinite(nowMs) && Number.isFinite(targetMs) ? nowMs - targetMs : Number.POSITIVE_INFINITY;
  const grade = judgeOffset(offsetMs, windows);
  return { grade, offsetMs, quality: gradeQuality(grade) };
}

/** Progress 0..1 of an active hold between `startMs` and `endMs`. */
export function holdProgress(startMs: number, endMs: number, nowMs: number): number {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs || !Number.isFinite(nowMs)) return 0;
  return clamp01((nowMs - startMs) / (endMs - startMs));
}

/**
 * Grades a hold release against its scheduled end. Releasing more than
 * `max(windows.ok, durationMs * 0.4)` early is a miss; otherwise the release
 * offset is judged normally (late releases are judged by lateness too).
 */
export function judgeHoldRelease(
  releaseMs: number,
  endMs: number,
  durationMs: number,
  windows: TimingWindows = DEFAULT_WINDOWS,
): RhythmJudgement {
  const offsetMs = Number.isFinite(releaseMs) && Number.isFinite(endMs) ? releaseMs - endMs : Number.POSITIVE_INFINITY;
  const dur = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
  const earlyAllowance = Math.max(windows.ok, dur * 0.4);
  if (Number.isFinite(offsetMs) && offsetMs < -earlyAllowance) {
    return { grade: 'miss', offsetMs, quality: 0 };
  }
  const grade = judgeOffset(offsetMs, windows);
  return { grade, offsetMs, quality: gradeQuality(grade) };
}

/** Returns the worse of two judgements by `GRADE_ORDER` (miss < ok < good < perfect). */
export function worseGrade(a: TimingGrade, b: TimingGrade): TimingGrade {
  const ia = GRADE_ORDER.indexOf(a);
  const ib = GRADE_ORDER.indexOf(b);
  return ia <= ib ? a : b;
}

export interface AccuracyState {
  totalNotes: number;
  judged: number;
  counts: Record<TimingGrade, number>;
  /** Sum of weights of judged notes. */
  weightTotal: number;
  /** Weighted multiplier sum (perfect = 1, good = 0.72, ok = 0.42, miss = 0). */
  weightSum: number;
  /** Current consecutive non-miss streak. */
  combo: number;
  bestCombo: number;
}

export function createAccuracyState(totalNotes = 0): AccuracyState {
  const total = Number.isFinite(totalNotes) ? Math.max(0, Math.floor(totalNotes)) : 0;
  return {
    totalNotes: total,
    judged: 0,
    counts: { perfect: 0, good: 0, ok: 0, miss: 0 },
    weightTotal: 0,
    weightSum: 0,
    combo: 0,
    bestCombo: 0,
  };
}

/** Records one judgement; ignores further records once `totalNotes` is reached. */
export function recordAccuracy(state: AccuracyState, grade: TimingGrade, weight = 1): AccuracyState {
  if (state.totalNotes > 0 && state.judged >= state.totalNotes) return state;
  const w = Number.isFinite(weight) && weight > 0 ? weight : 1;
  const counts = { ...state.counts, [grade]: state.counts[grade] + 1 };
  const combo = grade === 'miss' ? 0 : state.combo + 1;
  return {
    totalNotes: state.totalNotes,
    judged: state.judged + 1,
    counts,
    weightTotal: state.weightTotal + w,
    weightSum: state.weightSum + w * GRADE_MULTIPLIER[grade],
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
  };
}

/** Weighted accuracy percentage rounded to one decimal (0 when nothing is judged). */
export function accuracyPercent(state: AccuracyState): number {
  if (state.weightTotal <= 0) return 0;
  const pct = clamp((state.weightSum / state.weightTotal) * 100, 0, 100);
  return Math.round(pct * 10) / 10;
}

export function isFullCombo(state: AccuracyState): boolean {
  return state.judged > 0 && state.judged === state.totalNotes && state.counts.miss === 0;
}

export function isAllPerfect(state: AccuracyState): boolean {
  return state.judged > 0 && state.judged === state.totalNotes && state.counts.perfect === state.judged;
}

/** S ≥ 95% (or all-perfect), A ≥ 85%, B ≥ 70%, otherwise C. */
export function rankForAccuracy(percent: number, allPerfect = false): RhythmRank {
  if (allPerfect) return 'S';
  const p = Number.isFinite(percent) ? clamp(percent, 0, 100) : 0;
  if (p >= 95) return 'S';
  if (p >= 85) return 'A';
  if (p >= 70) return 'B';
  return 'C';
}

/** Convenience: rank directly from an accuracy state. */
export function accuracyRank(state: AccuracyState): RhythmRank {
  return rankForAccuracy(accuracyPercent(state), isAllPerfect(state));
}

// ---------------------------------------------------------------------------
// Falling-tile chart helpers (0.32.0)
// Shared by rhythm-tiles and any scroll-view rhythm presentation.
// ---------------------------------------------------------------------------

export interface RhythmChartStats {
  noteCount: number;
  tapCount: number;
  holdCount: number;
  chordCount: number;
  firstMs: number;
  lastEndMs: number;
  holdTotalMs: number;
}

/** Deterministic summary of a note list (chords = extra notes sharing a timestamp). */
export function chartStats(notes: readonly RhythmNote[]): RhythmChartStats {
  let tapCount = 0;
  let holdCount = 0;
  let firstMs = Number.POSITIVE_INFINITY;
  let lastEndMs = 0;
  let holdTotalMs = 0;
  const byTime = new Map<number, number>();
  for (const n of notes) {
    if (n.kind === 'hold') {
      holdCount += 1;
      holdTotalMs += Math.max(0, n.durationMs);
    } else {
      tapCount += 1;
    }
    if (n.atMs < firstMs) firstMs = n.atMs;
    const end = n.atMs + (n.kind === 'hold' ? Math.max(0, n.durationMs) : 0);
    if (end > lastEndMs) lastEndMs = end;
    byTime.set(n.atMs, (byTime.get(n.atMs) ?? 0) + 1);
  }
  let chordCount = 0;
  for (const count of byTime.values()) {
    if (count > 1) chordCount += count - 1;
  }
  return {
    noteCount: notes.length,
    tapCount,
    holdCount,
    chordCount,
    firstMs: Number.isFinite(firstMs) ? firstMs : 0,
    lastEndMs,
    holdTotalMs,
  };
}

/**
 * Scroll progress of a note: 0 when it spawns at the top, 1 when it reaches the
 * judgement line, >1 after passing it. Returns 0 for invalid travel windows.
 */
export function noteTravelProgress(atMs: number, nowMs: number, travelMs: number): number {
  if (!Number.isFinite(atMs) || !Number.isFinite(nowMs) || !Number.isFinite(travelMs) || travelMs <= 0) return 0;
  return (nowMs - (atMs - travelMs)) / travelMs;
}

/**
 * Notes that can intersect the scroll view: not yet finished more than `tailMs`
 * ago and spawning within `travelMs`. Keeps order and never mutates the input.
 */
export function notesInView(
  notes: readonly RhythmNote[],
  nowMs: number,
  travelMs: number,
  tailMs = 120,
): RhythmNote[] {
  if (!Number.isFinite(nowMs) || !Number.isFinite(travelMs) || travelMs <= 0) return [];
  const tail = Number.isFinite(tailMs) ? Math.max(0, tailMs) : 0;
  const horizon = nowMs + travelMs;
  const out: RhythmNote[] = [];
  for (const n of notes) {
    if (n.atMs > horizon) continue;
    const end = n.atMs + (n.kind === 'hold' ? Math.max(0, n.durationMs) : 0);
    if (end < nowMs - tail) continue;
    out.push(n);
  }
  return out;
}