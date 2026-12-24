import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WINDOWS,
  accuracyPercent,
  accuracyRank,
  buildRhythmChart,
  chartEndMs,
  chartStats,
  createAccuracyState,
  holdProgress,
  isAllPerfect,
  isFullCombo,
  judgeHoldRelease,
  judgeTap,
  noteTravelProgress,
  notesInView,
  rankForAccuracy,
  recordAccuracy,
  worseGrade,
} from '../src/index';

describe('@games/timing rhythm charts', () => {
  it('builds a deterministic sorted chart with leading and trailing room', () => {
    const a = buildRhythmChart({ bpm: 100, bars: 8, lanes: 4, density: 0.6, holdChance: 0.12, seed: 7 });
    const b = buildRhythmChart({ bpm: 100, bars: 8, lanes: 4, density: 0.6, holdChance: 0.12, seed: 7 });
    expect(a).toEqual(b);
    expect(a.bpm).toBe(100);
    expect(a.lanes).toBe(4);
    expect(a.bars).toBe(8);
    expect(a.notes.length).toBeGreaterThan(12);
    expect(a.notes.length).toBeLessThan(80);
    expect(a.notes.map((n) => n.id)).toEqual(a.notes.map((_, i) => i + 1));
    for (let i = 0; i < a.notes.length; i++) {
      const n = a.notes[i]!;
      expect(n.lane).toBeGreaterThanOrEqual(0);
      expect(n.lane).toBeLessThan(4);
      expect(n.atMs).toBeGreaterThan(a.leadInMs + 599);
      expect(n.atMs).toBeLessThan(a.leadInMs + 600 + 8 * 8 * (60000 / 100 / 2));
      expect(n.kind === 'tap' ? n.durationMs === 0 : n.durationMs === 60000 / 100).toBe(true);
      if (i > 0) expect(n.atMs).toBeGreaterThan(a.notes[i - 1]!.atMs);
    }
    expect(a.durationMs).toBeGreaterThan(chartEndMs(a.notes));
    expect(chartEndMs(a.notes)).toBeGreaterThan(a.leadInMs);
  });

  it('different seeds or densities change the pattern, while extremes normalize safely', () => {
    const a = buildRhythmChart({ seed: 1, bars: 8, density: 0.5 });
    const b = buildRhythmChart({ seed: 2, bars: 8, density: 0.5 });
    expect(a.notes.map((n) => `${n.lane}@${n.atMs}`)).not.toEqual(b.notes.map((n) => `${n.lane}@${n.atMs}`));
    const sparse = buildRhythmChart({ seed: 3, bars: 8, density: 0.15 });
    const dense = buildRhythmChart({ seed: 3, bars: 8, density: 1 });
    expect(dense.notes.length).toBeGreaterThan(sparse.notes.length);
    const clamped = buildRhythmChart({ bpm: 9999, bars: 0, lanes: 99, density: 9, holdChance: 9, leadInMs: 1, seed: 4 });
    expect(clamped.bpm).toBe(220);
    expect(clamped.bars).toBe(2);
    expect(clamped.lanes).toBe(6);
    expect(clamped.leadInMs).toBe(600);
    expect(clamped.notes.length).toBeGreaterThan(0);
    expect(clamped.notes.every((n) => n.kind === 'hold' || n.kind === 'tap')).toBe(true);
  });

  it('holds never overlap another note in the same lane and every strong beat anchors a note', () => {
    const chart = buildRhythmChart({ bpm: 120, bars: 10, lanes: 3, density: 0.8, holdChance: 0.35, seed: 11 });
    const holds = chart.notes.filter((n) => n.kind === 'hold');
    expect(holds.length).toBeGreaterThan(0);
    for (const h of holds) {
      const conflict = chart.notes.some(
        (n) => n.id !== h.id && n.lane === h.lane && n.atMs > h.atMs && n.atMs < h.atMs + h.durationMs + 100,
      );
      expect(conflict).toBe(false);
    }
    const stepMs = 60000 / 120 / 2;
    for (let bar = 0; bar < 10; bar++) {
      const beatMs = chart.leadInMs + 600 + bar * 8 * stepMs;
      expect(chart.notes.some((n) => n.atMs === beatMs)).toBe(true);
    }
    expect(new Set(chart.notes.map((n) => n.lane)).size).toBeGreaterThan(1);
    expect(chart.notes.some((n, i) => i > 0 && n.lane !== chart.notes[i - 1]!.lane && chart.notes[i]!.kind === 'tap')).toBe(true);
  });

  it('chartEndMs handles taps, holds and empty lists', () => {
    expect(chartEndMs([])).toBe(0);
    expect(chartEndMs([{ id: 1, lane: 0, atMs: 100, kind: 'tap', durationMs: 500 }])).toBe(100);
    expect(chartEndMs([
      { id: 1, lane: 0, atMs: 100, kind: 'tap', durationMs: 0 },
      { id: 2, lane: 1, atMs: 200, kind: 'hold', durationMs: 400 },
    ])).toBe(600);
  });
});

describe('@games/timing rhythm judgements', () => {
  it('judges taps around the target with default windows', () => {
    expect(judgeTap(1000, 1000)).toEqual({ grade: 'perfect', offsetMs: 0, quality: 1 });
    expect(judgeTap(1040, 1000).grade).toBe('perfect');
    expect(judgeTap(1000, 1100).grade).toBe('good');
    expect(judgeTap(1000, 1150).grade).toBe('ok');
    expect(judgeTap(1000, 1250)).toMatchObject({ grade: 'miss', quality: 0 });
    expect(judgeTap(Number.NaN, 1000).grade).toBe('miss');
    const t = judgeTap(1080, 1000);
    expect(t.offsetMs).toBe(80);
    expect(t.quality).toBeCloseTo(0.72, 6);
  });

  it('custom windows override defaults', () => {
    const tight = { perfect: 20, good: 40, ok: 60 };
    expect(judgeTap(1000, 1030, tight).grade).toBe('good');
    expect(judgeTap(1000, 1070, tight).grade).toBe('miss');
    expect(DEFAULT_WINDOWS).toEqual({ perfect: 55, good: 110, ok: 170 });
  });

  it('holdProgress clamps across start/end and handles invalid inputs', () => {
    expect(holdProgress(100, 500, 100)).toBe(0);
    expect(holdProgress(100, 500, 300)).toBe(0.5);
    expect(holdProgress(100, 500, 900)).toBe(1);
    expect(holdProgress(500, 500, 500)).toBe(0);
    expect(holdProgress(100, 500, Number.NaN)).toBe(0);
  });

  it('judgeHoldRelease misses early drops, grades late releases and allows near-end releases', () => {
    // 500ms hold ending at 1500.
    expect(judgeHoldRelease(1000, 1500, 500).grade).toBe('miss');
    expect(judgeHoldRelease(1310, 1500, 500).grade).toBe('miss');
    expect(judgeHoldRelease(1380, 1500, 500).grade).toBe('ok');
    expect(judgeHoldRelease(1450, 1500, 500).grade).toBe('perfect');
    expect(judgeHoldRelease(1500, 1500, 500).grade).toBe('perfect');
    expect(judgeHoldRelease(1570, 1500, 500).grade).toBe('good');
    expect(judgeHoldRelease(1650, 1500, 500).grade).toBe('ok');
    expect(judgeHoldRelease(1800, 1500, 500).grade).toBe('miss');
  });

  it('worseGrade orders miss < ok < good < perfect', () => {
    expect(worseGrade('perfect', 'good')).toBe('good');
    expect(worseGrade('ok', 'good')).toBe('ok');
    expect(worseGrade('miss', 'perfect')).toBe('miss');
    expect(worseGrade('perfect', 'perfect')).toBe('perfect');
  });
});

describe('@games/timing accuracy and rank', () => {
  it('records judgements, weighted accuracy, combo and best combo', () => {
    let s = createAccuracyState(4);
    expect(s).toEqual({
      totalNotes: 4,
      judged: 0,
      counts: { perfect: 0, good: 0, ok: 0, miss: 0 },
      weightTotal: 0,
      weightSum: 0,
      combo: 0,
      bestCombo: 0,
    });
    expect(accuracyPercent(s)).toBe(0);
    s = recordAccuracy(s, 'perfect');
    s = recordAccuracy(s, 'good');
    s = recordAccuracy(s, 'ok');
    expect(s.judged).toBe(3);
    expect(s.counts).toEqual({ perfect: 1, good: 1, ok: 1, miss: 0 });
    expect(s.combo).toBe(3);
    expect(s.bestCombo).toBe(3);
    expect(accuracyPercent(s)).toBeCloseTo(((1 + 0.72 + 0.42) / 3) * 100, 1);
    s = recordAccuracy(s, 'miss');
    expect(s.combo).toBe(0);
    expect(s.bestCombo).toBe(3);
    expect(s.counts.miss).toBe(1);
    expect(accuracyPercent(s)).toBeCloseTo(((1 + 0.72 + 0.42) / 4) * 100, 1);
    expect(isFullCombo(s)).toBe(false);
    expect(isAllPerfect(s)).toBe(false);
  });

  it('ignores records beyond totalNotes and handles weights / defaults', () => {
    let s = createAccuracyState(1);
    s = recordAccuracy(s, 'perfect', 2);
    expect(s.weightTotal).toBe(2);
    expect(accuracyPercent(s)).toBe(100);
    const again = recordAccuracy(s, 'miss');
    expect(again).toBe(s);
    const free = createAccuracyState(0);
    const w = recordAccuracy(free, 'good', -5);
    expect(w.weightTotal).toBe(1);
    expect(w.judged).toBe(1);
    expect(accuracyPercent(recordAccuracy(createAccuracyState(0), 'miss'))).toBe(0);
  });

  it('flags full combo and all perfect only when every note is judged', () => {
    let fc = createAccuracyState(2);
    fc = recordAccuracy(fc, 'perfect');
    fc = recordAccuracy(fc, 'good');
    expect(isFullCombo(fc)).toBe(true);
    expect(isAllPerfect(fc)).toBe(false);
    fc = recordAccuracy(fc, 'good');
    expect(fc.judged).toBe(2);
    const empty = createAccuracyState(0);
    expect(isFullCombo(empty)).toBe(false);
    expect(isAllPerfect(empty)).toBe(false);
    let ap = createAccuracyState(2);
    ap = recordAccuracy(ap, 'perfect');
    ap = recordAccuracy(ap, 'perfect');
    expect(isAllPerfect(ap)).toBe(true);
    expect(isFullCombo(ap)).toBe(true);
  });

  it('maps accuracy thresholds to S/A/B/C and forces S for all-perfect', () => {
    expect(rankForAccuracy(100)).toBe('S');
    expect(rankForAccuracy(95)).toBe('S');
    expect(rankForAccuracy(94.9)).toBe('A');
    expect(rankForAccuracy(85)).toBe('A');
    expect(rankForAccuracy(84.9)).toBe('B');
    expect(rankForAccuracy(70)).toBe('B');
    expect(rankForAccuracy(69.9)).toBe('C');
    expect(rankForAccuracy(0)).toBe('C');
    expect(rankForAccuracy(10, true)).toBe('S');
    expect(rankForAccuracy(Number.NaN)).toBe('C');
    expect(accuracyRank(createAccuracyState(0))).toBe('C');
  });

  it('ranks a full perfect run as S and a mixed run correctly from state', () => {
    let s = createAccuracyState(4);
    for (const g of ['perfect', 'perfect', 'perfect', 'good'] as const) s = recordAccuracy(s, g);
    expect(accuracyPercent(s)).toBe(93);
    expect(accuracyRank(s)).toBe('A');
    expect(isFullCombo(s)).toBe(true);
    let p = createAccuracyState(3);
    for (let i = 0; i < 3; i++) p = recordAccuracy(p, 'perfect');
    expect(accuracyRank(p)).toBe('S');
    expect(isAllPerfect(p)).toBe(true);
  });

  it('keeps legacy charts byte-identical when chordChance is omitted and adds chords when requested', () => {
    const base = { bpm: 112, bars: 10, lanes: 4, density: 0.7, holdChance: 0.15, seed: 99 };
    const legacy = buildRhythmChart(base);
    expect(buildRhythmChart({ ...base, chordChance: 0 })).toEqual(legacy);
    const chords = buildRhythmChart({ ...base, chordChance: 0.35 });
    expect(chords.notes.length).toBeGreaterThan(legacy.notes.length);
    expect(chartStats(chords.notes).chordCount).toBeGreaterThan(0);
    expect(new Set(chords.notes.map((n) => `${n.atMs}:${n.lane}`)).size).toBe(chords.notes.length);
  });

  it('computes chart stats and scroll view helpers for taps and holds', () => {
    const chart = buildRhythmChart({ bpm: 120, bars: 4, lanes: 4, density: 0.8, holdChance: 0.4, chordChance: 0.2, seed: 5 });
    const stats = chartStats(chart.notes);
    expect(stats.noteCount).toBe(chart.notes.length);
    expect(stats.tapCount + stats.holdCount).toBe(stats.noteCount);
    expect(stats.holdCount).toBeGreaterThan(0);
    expect(stats.lastEndMs).toBeGreaterThanOrEqual(stats.firstMs);
    expect(chartStats([]).noteCount).toBe(0);
    expect(chartStats([]).firstMs).toBe(0);
    expect(noteTravelProgress(2000, 1500, 1000)).toBeCloseTo(0.5, 6);
    expect(noteTravelProgress(2000, 1500, 0)).toBe(0);
    const notes = [
      { id: 1, lane: 0, atMs: 1000, kind: 'tap' as const, durationMs: 0 },
      { id: 2, lane: 1, atMs: 1800, kind: 'hold' as const, durationMs: 600 },
      { id: 3, lane: 2, atMs: 5000, kind: 'tap' as const, durationMs: 0 },
    ];
    const view = notesInView(notes, 2000, 800, 100);
    expect(view.map((n) => n.id)).toEqual([2]);
    expect(notesInView(notes, 1250, 800, 300).map((n) => n.id)).toEqual([1, 2]);
    expect(notesInView(notes, 2000, 0)).toEqual([]);
    expect(notesInView(notes, 4200, 800, 0).map((n) => n.id)).toEqual([3]);
  });
});