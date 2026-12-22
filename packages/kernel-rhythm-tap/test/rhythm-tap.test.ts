import { describe, expect, it } from 'vitest';
import { comboMultiplier, createAccuracyState } from '@games/timing';
import {
  RHYTHM_TAP_DIFFS,
  RHYTHM_TAP_SONGS,
  activeHoldProgress,
  createStateRhythmTap,
  dispatchRhythmTap,
  normalizeConfigRhythmTap,
  rhythmTapChartFor,
  rhythmTapSummary,
  type RhythmTapEvent,
  type StateRhythmTap,
} from '../src/index';

function tick(state: StateRhythmTap, ms: number): { state: StateRhythmTap; events: RhythmTapEvent[] } {
  return dispatchRhythmTap(state, { type: 'tick', ms });
}

function advanceTo(state: StateRhythmTap, targetMs: number, step = 50): { state: StateRhythmTap; events: RhythmTapEvent[] } {
  let s = state;
  const events: RhythmTapEvent[] = [];
  while (s.timeMs + step <= targetMs && s.status === 'playing') {
    const r = tick(s, step);
    s = r.state;
    events.push(...r.events);
  }
  const remain = targetMs - s.timeMs;
  if (remain > 0 && s.status === 'playing') {
    const r = tick(s, remain);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** Ticks atomically so the press lands exactly at note.atMs. */
function pressAt(state: StateRhythmTap, targetMs: number, lane: number) {
  const adv = advanceTo(state, targetMs);
  return dispatchRhythmTap(adv.state, { type: 'press', lane });
}

/** Isolate one note in an otherwise empty chart to unit-test timing paths. */
function soloState(base: StateRhythmTap, noteId: number): StateRhythmTap {
  const note = base.notes.find((n) => n.id === noteId)!;
  return {
    ...base,
    timeMs: 0,
    notes: [{ ...note, status: 'pending', grade: '', offsetMs: 0 }],
    totalNotes: 1,
    judged: 0,
    activeHolds: [],
    laneHeld: [false, false, false, false],
    accuracy: createAccuracyState(1),
    combo: { combo: 0, best: 0, total: 0 },
    score: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastNoteId: 0,
    lastLane: 0,
    lastGrade: '',
    lastOffsetMs: 0,
    lastPoints: 0,
    lastAuto: 0,
  };
}

/** Plays a list of notes perfectly (holds released just before their end) in timeline order. */
function playPerfect(state: StateRhythmTap, notes = state.notes): StateRhythmTap {
  let s = state;
  const queue = notes.map((n) => ({ ...n }));
  let qi = 0;
  const held = new Map<number, number>();
  let guard = 0;
  while (qi < queue.length && s.status === 'playing' && guard < 100000) {
    guard += 1;
    for (const [noteId, lane] of [...held]) {
      const n = queue.find((x) => x.id === noteId)!;
      if (s.timeMs >= n.atMs + n.durationMs - 10) {
        s = dispatchRhythmTap(s, { type: 'release', lane }).state;
        held.delete(noteId);
      }
    }
    const nextNote = queue[qi];
    if (nextNote && nextNote.atMs <= s.timeMs + 5) {
      const targetMs = nextNote.atMs;
      if (s.timeMs < targetMs) s = advanceTo(s, targetMs, 5).state;
      const r = dispatchRhythmTap(s, { type: 'press', lane: nextNote.lane });
      s = r.state;
      if (nextNote.kind === 'hold') held.set(nextNote.id, nextNote.lane);
      else s = dispatchRhythmTap(s, { type: 'release', lane: nextNote.lane }).state;
      qi += 1;
    } else if (s.timeMs >= s.finishAtMs) {
      break;
    } else {
      s = tick(s, 5).state;
    }
  }
  return s;
}

describe('kernel-rhythm-tap config and chart', () => {
  it('normalizes song and difficulty with safe defaults', () => {
    expect(normalizeConfigRhythmTap(undefined)).toEqual({ song: 'dawn', difficulty: 'normal' });
    expect(normalizeConfigRhythmTap({ song: 'spark', difficulty: 'hard' })).toEqual({ song: 'spark', difficulty: 'hard' });
    expect(normalizeConfigRhythmTap({ song: 'jazz', difficulty: 'insane' })).toEqual({ song: 'dawn', difficulty: 'normal' });
    expect(normalizeConfigRhythmTap({ song: 'tide', difficulty: 'easy' })).toEqual({ song: 'tide', difficulty: 'easy' });
  });

  it('boots a deterministic 4-lane chart with lead-in, taps and holds', () => {
    const a = createStateRhythmTap({ song: 'tide', difficulty: 'normal' });
    const b = createStateRhythmTap({ song: 'tide', difficulty: 'normal' });
    expect(a).toEqual(b);
    expect(a.song).toBe('tide');
    expect(a.difficulty).toBe('normal');
    expect(a.lanes).toBe(4);
    expect(a.bpm).toBe(RHYTHM_TAP_SONGS.tide.bpm);
    expect(a.windows).toEqual(RHYTHM_TAP_DIFFS.normal.windows);
    expect(a.status).toBe('playing');
    expect(a.timeMs).toBe(0);
    expect(a.totalNotes).toBe(a.notes.length);
    expect(a.totalNotes).toBeGreaterThan(20);
    expect(a.notes.every((n) => n.status === 'pending' && n.grade === '')).toBe(true);
    expect(a.notes.some((n) => n.kind === 'tap')).toBe(true);
    expect(a.notes.some((n) => n.kind === 'hold')).toBe(true);
    expect(a.notes.reduce((s, n) => s + (n.kind === 'hold' ? n.durationMs : 0), 0)).toBeGreaterThan(0);
    expect(a.notes.every((n) => n.atMs >= a.leadInMs + 600)).toBe(true);
    expect(a.durationMs).toBeGreaterThan(a.timeMs);
    expect(a.score).toBe(0);
    expect(a.accuracy.judged).toBe(0);
    expect(a.combo).toEqual({ combo: 0, best: 0, total: 0 });
    expect(a.lastEvent).toBe('');
    expect(rhythmTapSummary(a).rank).toBe('C');
  });

  it('difficulty specs raise density/bars and tighten windows', () => {
    const easy = rhythmTapChartFor('dawn', 'easy');
    const normal = rhythmTapChartFor('dawn', 'normal');
    const hard = rhythmTapChartFor('dawn', 'hard');
    expect(easy.notes.length).toBeLessThan(hard.notes.length);
    expect(easy.lanes).toBe(4);
    expect(RHYTHM_TAP_DIFFS.easy.windows.ok).toBeGreaterThan(RHYTHM_TAP_DIFFS.normal.windows.ok);
    expect(RHYTHM_TAP_DIFFS.hard.windows.perfect).toBeLessThan(RHYTHM_TAP_DIFFS.normal.windows.perfect);
    expect(normal.notes.length).toBeGreaterThan(0);
  });

  it('all three songs yield distinct deterministic charts', () => {
    const keys = (['dawn', 'tide', 'spark'] as const).map((song) =>
      rhythmTapChartFor(song, 'normal').notes.map((n) => `${n.lane}:${n.atMs}`).join('|'),
    );
    expect(new Set(keys).size).toBe(3);
    expect(keys[0]).toBe(rhythmTapChartFor('dawn', 'normal').notes.map((n) => `${n.lane}:${n.atMs}`).join('|'));
  });
});

describe('kernel-rhythm-tap taps and scoring', () => {
  it('hits a tap exactly at its time for a perfect judgement and combo/score', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const firstTap = base.notes.find((n) => n.kind === 'tap')!;
    const solo = soloState(base, firstTap.id);
    const res = pressAt(solo, firstTap.atMs, firstTap.lane);
    const s = res.state;
    expect(res.events).toEqual([{ type: 'hit', noteId: firstTap.id, lane: firstTap.lane, grade: 'perfect', offsetMs: 0, points: 100, combo: 1, kind: 'tap' }]);
    expect(s.judged).toBe(1);
    expect(s.notes[0]).toMatchObject({ id: firstTap.id, status: 'hit', grade: 'perfect', offsetMs: 0 });
    expect(s.accuracy.counts.perfect).toBe(1);
    expect(s.combo).toEqual({ combo: 1, best: 1, total: 100 });
    expect(s.score).toBe(100);
    expect(s.lastEvent).toBe('hit');
    expect(s.lastNoteId).toBe(firstTap.id);
    expect(s.lastGrade).toBe('perfect');
    expect(s.lastPoints).toBe(100);
    expect(s.laneHeld[firstTap.lane]).toBe(true);
    const rel = dispatchRhythmTap(s, { type: 'release', lane: firstTap.lane });
    expect(rel.state.laneHeld[firstTap.lane]).toBe(false);
    expect(rel.events).toEqual([]);
  });

  it('judges slightly early/late taps as good/ok and late beyond window as miss', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'normal' });
    const firstTap = base.notes.find((n) => n.kind === 'tap')!;
    const solo = soloState(base, firstTap.id);
    const windows = base.windows;
    const earlyGood = pressAt(solo, firstTap.atMs - (windows.perfect + 1), firstTap.lane);
    expect(earlyGood.events[0]).toMatchObject({ type: 'hit', grade: 'good', offsetMs: -(windows.perfect + 1) });
    expect(earlyGood.state.lastGrade).toBe('good');
    expect(earlyGood.state.score).toBe(72);

    const lateOk = pressAt(solo, firstTap.atMs + windows.good + 1, firstTap.lane);
    expect(lateOk.events[0]).toMatchObject({ type: 'hit', grade: 'ok', offsetMs: windows.good + 1 });
    expect(lateOk.state.score).toBe(42);

    const auto = advanceTo(solo, firstTap.atMs + windows.ok + 1);
    const missEv = auto.events.find((e) => e.type === 'miss');
    expect(missEv).toMatchObject({ type: 'miss', noteId: firstTap.id, auto: true });
    expect(auto.state.notes[0]?.status).toBe('miss');
    expect(auto.state.judged).toBe(1);
    expect(auto.state.accuracy.counts.miss).toBe(1);
    expect(auto.state.lastEvent).toBe('miss');
    expect(auto.state.lastAuto).toBe(1);
  });

  it('pressing a lane with no note nearby is an empty press and does not change accuracy', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const first = base.notes[0]!;
    const emptyLane = (first.lane + 1) % 4;
    const res = dispatchRhythmTap(base, { type: 'press', lane: emptyLane });
    expect(res.events).toEqual([{ type: 'empty', lane: emptyLane }]);
    expect(res.state.laneHeld[emptyLane]).toBe(true);
    expect(res.state.judged).toBe(0);
    expect(res.state.accuracy.judged).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.state.lastEvent).toBe('empty');
    const again = dispatchRhythmTap(res.state, { type: 'press', lane: emptyLane });
    expect(again.state).toBe(res.state);
    expect(again.events).toEqual([{ type: 'empty', lane: emptyLane }]);
  });

  it('consecutive hits build combo and multiplier while a miss resets only the current combo', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const firstThree = base.notes.slice(0, 3);
    let s = playPerfect(base, firstThree);
    if (s.activeHolds.length > 0) s = advanceTo(s, s.activeHolds[0]!.endMs + 10).state;
    const expected = 100 * comboMultiplier(1) + 100 * comboMultiplier(2) + 100 * comboMultiplier(3);
    expect(s.combo.combo).toBe(3);
    expect(s.combo.best).toBe(3);
    expect(s.score).toBe(expected);
    expect(s.accuracy.counts.miss).toBe(0);
    const nextNote = base.notes[3]!;
    s = advanceTo(s, nextNote.atMs + s.windows.ok + 1).state;
    expect(s.combo.combo).toBe(0);
    expect(s.combo.best).toBeGreaterThanOrEqual(3);
    expect(s.accuracy.counts.miss).toBeGreaterThanOrEqual(1);
  });
});

describe('kernel-rhythm-tap holds', () => {
  it('starts a hold, grades it at completion and keeps the lane held until release', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const hold = base.notes.find((n) => n.kind === 'hold')!;
    const solo = soloState(base, hold.id);
    const start = pressAt(solo, hold.atMs, hold.lane);
    expect(start.events).toEqual([{ type: 'hold-start', noteId: hold.id, lane: hold.lane, grade: 'perfect', offsetMs: 0 }]);
    expect(start.state.judged).toBe(0);
    expect(start.state.activeHolds).toHaveLength(1);
    expect(start.state.notes[0]?.status).toBe('active');
    expect(start.state.lastEvent).toBe('hold-start');
    expect(start.state.lastPoints).toBe(0);
    expect(activeHoldProgress(start.state, hold.id)).toBeCloseTo(0, 5);
    const mid = advanceTo(start.state, hold.atMs + hold.durationMs / 2);
    expect(activeHoldProgress(mid.state, hold.id)).toBeCloseTo(0.5, 1);
    expect(mid.events).toEqual([]);
    const end = advanceTo(mid.state, hold.atMs + hold.durationMs + 10);
    const endEv = end.events.find((e) => e.type === 'hold-end');
    expect(endEv).toMatchObject({ type: 'hold-end', noteId: hold.id, lane: hold.lane, grade: 'perfect' });
    expect(end.state.judged).toBe(1);
    expect(end.state.activeHolds).toHaveLength(0);
    expect(end.state.accuracy.counts.perfect).toBe(1);
    expect(end.state.notes[0]?.status).toBe('hit');
    expect(end.state.score).toBe(160);
    expect(end.state.lastEvent).toBe('hold-end');
    expect(activeHoldProgress(end.state, hold.id)).toBe(0);
    const rel = dispatchRhythmTap(end.state, { type: 'release', lane: hold.lane });
    expect(rel.state.laneHeld[hold.lane]).toBe(false);
    expect(rel.events).toEqual([]);
  });

  it('releasing a hold too early turns it into a miss; releasing just before the end is allowed', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const hold = base.notes.find((n) => n.kind === 'hold')!;
    const solo = soloState(base, hold.id);
    const started = pressAt(solo, hold.atMs, hold.lane).state;
    const early = advanceTo(started, hold.atMs + 100);
    const relEarly = dispatchRhythmTap(early.state, { type: 'release', lane: hold.lane });
    expect(relEarly.events).toEqual([{ type: 'miss', noteId: hold.id, lane: hold.lane, auto: false, timeMs: early.state.timeMs }]);
    expect(relEarly.state.notes[0]?.grade).toBe('miss');
    expect(relEarly.state.judged).toBe(1);
    expect(relEarly.state.lastEvent).toBe('miss');
    expect(relEarly.state.laneHeld[hold.lane]).toBe(false);

    const solo2 = soloState(base, hold.id);
    const started2 = pressAt(solo2, hold.atMs, hold.lane).state;
    const nearEnd = advanceTo(started2, hold.atMs + hold.durationMs - 20);
    const relOk = dispatchRhythmTap(nearEnd.state, { type: 'release', lane: hold.lane });
    expect(relOk.events[0]).toMatchObject({ type: 'hold-end', noteId: hold.id, grade: 'perfect' });
    expect(relOk.state.notes[0]?.status).toBe('hit');
  });

  it('a hold started late is capped by the worse of press and release grades', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'normal' });
    const hold = base.notes.find((n) => n.kind === 'hold')!;
    const solo = soloState(base, hold.id);
    const started = pressAt(solo, hold.atMs + base.windows.perfect + 5, hold.lane);
    expect(started.events[0]).toMatchObject({ type: 'hold-start', grade: 'good' });
    const nearEnd = advanceTo(started.state, hold.atMs + hold.durationMs - 5);
    const rel = dispatchRhythmTap(nearEnd.state, { type: 'release', lane: hold.lane });
    expect(rel.events[0]).toMatchObject({ type: 'hold-end', grade: 'good' });
  });
});

describe('kernel-rhythm-tap lifecycle and purity', () => {
  it('rejects invalid commands and returns the exact same state with an invalid event', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    for (const cmd of [
      { type: 'tick', ms: 0 },
      { type: 'tick', ms: -10 },
      { type: 'tick', ms: Number.NaN },
      { type: 'press', lane: -1 },
      { type: 'press', lane: 4 },
      { type: 'press', lane: 1.5 },
      { type: 'release', lane: 9 },
    ] as const) {
      const res = dispatchRhythmTap(base, cmd as never);
      expect(res.state).toBe(base);
      expect(res.events[0]?.type).toBe('invalid');
      expect(res.state.rngState).toBe(base.rngState);
    }
  });

  it('a full perfect playback reaches done with S rank, 100% accuracy, full combo and all-perfect', () => {
    let s = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const events: RhythmTapEvent[] = [];
    const queue = s.notes.map((n) => ({ ...n }));
    let qi = 0;
    const held = new Map<number, number>();
    while (s.status === 'playing') {
      for (const [noteId, lane] of [...held]) {
        const note = queue.find((n) => n.id === noteId)!;
        if (s.timeMs >= note.atMs + note.durationMs - 10) {
          const r = dispatchRhythmTap(s, { type: 'release', lane });
          s = r.state;
          events.push(...r.events);
          held.delete(noteId);
        }
      }
      while (qi < queue.length && queue[qi]!.atMs <= s.timeMs) {
        const n = queue[qi]!;
        const r = dispatchRhythmTap(s, { type: 'press', lane: n.lane });
        s = r.state;
        events.push(...r.events);
        if (n.kind === 'hold') held.set(n.id, n.lane);
        else {
          const rel = dispatchRhythmTap(s, { type: 'release', lane: n.lane });
          s = rel.state;
          events.push(...rel.events);
        }
        qi += 1;
      }
      if (s.status === 'playing') {
        const r = tick(s, 10);
        s = r.state;
        events.push(...r.events);
      }
    }
    const summary = rhythmTapSummary(s);
    expect(events.filter((e) => e.type === 'miss')).toEqual([]);
    expect(summary.judged).toBe(summary.totalNotes);
    expect(summary.accuracy).toBe(100);
    expect(summary.rank).toBe('S');
    expect(summary.fullCombo).toBe(true);
    expect(summary.allPerfect).toBe(true);
    expect(summary.counts.perfect).toBe(summary.totalNotes);
    expect(summary.maxCombo).toBe(summary.totalNotes);
    expect(s.endedReason).toBe('complete');
    expect(events[events.length - 1]).toMatchObject({ type: 'done', score: s.score, rank: 'S', accuracy: 100, fullCombo: true, allPerfect: true });
    expect(s.activeHolds).toEqual([]);
    const after = dispatchRhythmTap(s, { type: 'press', lane: 0 });
    expect(after.state).toBe(s);
    expect(after.events[0]?.type).toBe('invalid');
    const afterTick = dispatchRhythmTap(s, { type: 'tick', ms: 50 });
    expect(afterTick.state).toBe(s);
    expect(afterTick.events).toEqual([]);
  });

  it('auto-missing every note still finishes the chart with a C rank', () => {
    let s = createStateRhythmTap({ song: 'spark', difficulty: 'easy' });
    const total = s.totalNotes;
    const events: RhythmTapEvent[] = [];
    while (s.status === 'playing') {
      const r = tick(s, 500);
      s = r.state;
      events.push(...r.events);
    }
    expect(s.judged).toBe(total);
    expect(s.accuracy.counts.miss).toBe(total);
    expect(s.accuracy.counts.perfect + s.accuracy.counts.good + s.accuracy.counts.ok).toBe(0);
    expect(s.score).toBe(0);
    expect(s.combo.combo).toBe(0);
    expect(rhythmTapSummary(s).accuracy).toBe(0);
    expect(rhythmTapSummary(s).rank).toBe('C');
    expect(events.filter((e) => e.type === 'miss')).toHaveLength(total);
    expect(events[events.length - 1]).toMatchObject({ type: 'done', rank: 'C', fullCombo: false, allPerfect: false });
    expect(s.endedReason).toBe('complete');
    expect(s.lastEvent).toBe('done');
  });

  it('restarting via a fresh createState resets everything deterministically', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const first = base.notes[0]!;
    let s = pressAt(base, first.atMs, first.lane).state;
    s = tick(s, 1000).state;
    const fresh = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    expect(fresh).toEqual(createStateRhythmTap({ song: 'dawn', difficulty: 'easy' }));
    expect(fresh.timeMs).toBe(0);
    expect(fresh.judged).toBe(0);
    expect(fresh.score).toBe(0);
    expect(fresh.status).toBe('playing');
    expect(fresh.endedReason).toBe('');
    expect(fresh.lastEvent).toBe('');
    expect(fresh.laneHeld.every((v) => v === false)).toBe(true);
    expect(fresh.activeHolds).toEqual([]);
    expect(fresh.notes.every((n) => n.status === 'pending')).toBe(true);
    expect(fresh).not.toEqual(s);
  });

  it('summary exposes progress, tap/hold counts and grade labels', () => {
    const s = createStateRhythmTap({ song: 'tide', difficulty: 'normal' });
    const sum = rhythmTapSummary(s);
    expect(sum.tapCount + sum.holdCount).toBe(s.totalNotes);
    expect(sum.holdCount).toBeGreaterThan(0);
    expect(sum.judged).toBe(0);
    expect(sum.progress).toBe(0);
    expect(sum.counts).toEqual({ perfect: 0, good: 0, ok: 0, miss: 0 });
    const mid = advanceTo(s, s.finishAtMs / 2).state;
    expect(rhythmTapSummary(mid).progress).toBeCloseTo(0.5, 2);
  });

  it('playPerfect helper resolves the whole chart cleanly', () => {
    const base = createStateRhythmTap({ song: 'dawn', difficulty: 'easy' });
    const done = playPerfect(base);
    // playPerfect may stop once all notes are played but before finishAtMs; tick through the tail.
    const fin = advanceTo(done, done.finishAtMs + 10).state;
    expect(rhythmTapSummary(fin).accuracy).toBe(100);
    expect(fin.status).toBe('done');
  });
});