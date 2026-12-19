import { describe, expect, it } from 'vitest';
import {
  KEYS_LANES,
  KEYS_LEAD_IN_MS,
  KEYS_TRACKS,
  buildKeysChart,
  createStateKeys,
  dispatchKeys,
  keysAccuracy,
  keysJudgeOffset,
  keysMultiplier,
  normalizeConfigKeys,
  tickKeys,
  type StateKeys,
} from '../src/index';

function start(data: unknown): StateKeys {
  const step = dispatchKeys(createStateKeys(data), { type: 'start' });
  expect(step.state.status).toBe('playing');
  expect(step.events[0]?.type).toBe('start');
  return step.state;
}

describe('kernel-keys helpers', () => {
  it('normalizes config and builds deterministic original charts', () => {
    expect(normalizeConfigKeys(null)).toEqual({ track: 'starlight', speed: 'normal' });
    expect(normalizeConfigKeys({ track: 'dawn', speed: 'fast' })).toEqual({ track: 'dawn', speed: 'fast' });
    expect(normalizeConfigKeys({ track: 'x', speed: 'y' })).toEqual({ track: 'starlight', speed: 'normal' });
    for (const id of ['dawn', 'starlight', 'breeze'] as const) {
      const chart = buildKeysChart(id, 'normal');
      expect(chart).toHaveLength(KEYS_TRACKS[id].notes);
      expect(chart[0]?.timeMs).toBe(KEYS_LEAD_IN_MS);
      for (let i = 0; i < chart.length; i++) {
        const note = chart[i]!;
        expect(note.lane).toBeGreaterThanOrEqual(0);
        expect(note.lane).toBeLessThan(KEYS_LANES);
        if (i > 0) {
          expect(note.timeMs).toBeGreaterThan(chart[i - 1]!.timeMs);
          expect(note.lane !== chart[i - 1]!.lane || note.lane !== chart[i - 2]?.lane).toBe(true);
        }
      }
      expect(buildKeysChart(id, 'normal')).toEqual(chart);
      expect(buildKeysChart(id, 'fast')[1]!.timeMs).toBeLessThan(chart[1]!.timeMs);
      expect(buildKeysChart(id, 'slow')[1]!.timeMs).toBeGreaterThan(chart[1]!.timeMs);
    }
  });

  it('judges offsets into grades and scales multiplier every ten combo', () => {
    expect(keysJudgeOffset(0)).toBe('perfect');
    expect(keysJudgeOffset(55)).toBe('perfect');
    expect(keysJudgeOffset(56)).toBe('good');
    expect(keysJudgeOffset(110)).toBe('good');
    expect(keysJudgeOffset(111)).toBe('ok');
    expect(keysJudgeOffset(170)).toBe('ok');
    expect(keysJudgeOffset(171)).toBe('miss');
    expect(keysJudgeOffset(Number.NaN)).toBe('miss');
    expect(keysMultiplier(0)).toBe(1);
    expect(keysMultiplier(9)).toBe(1);
    expect(keysMultiplier(10)).toBe(1.5);
    expect(keysMultiplier(20)).toBe(2);
    expect(keysMultiplier(60)).toBe(4);
    expect(keysMultiplier(500)).toBe(4);
    expect(keysAccuracy({ perfect: 4, good: 0, ok: 0, miss: 0 })).toBe(1);
    expect(keysAccuracy({ perfect: 0, good: 0, ok: 0, miss: 0 })).toBe(0);
    expect(keysAccuracy({ perfect: 1, good: 1, ok: 1, miss: 1 })).toBeCloseTo((1 + 0.72 + 0.42) / 4, 6);
  });

  it('ignores ticks and hits before start and starts only once', () => {
    const ready = createStateKeys(1);
    expect(ready.status).toBe('ready');
    expect(tickKeys(ready, 1000).state.timeMs).toBe(0);
    expect(dispatchKeys(ready, { type: 'hit', lane: 0 }).events).toEqual([]);
    const playing = start(1);
    expect(dispatchKeys(playing, { type: 'start' }).events).toEqual([]);
  });
});

describe('kernel-keys hitting and missing', () => {
  it('scores a perfect hit on the first note', () => {
    let state = start(2);
    const first = state.notes[0]!;
    state = tickKeys(state, first.timeMs).state;
    const step = dispatchKeys(state, { type: 'hit', lane: first.lane });
    state = step.state;
    expect(step.events[0]).toMatchObject({ type: 'hit', grade: 'perfect', points: 100, combo: 1, offsetMs: 0 });
    expect(state.score).toBe(100);
    expect(state.combo).toBe(1);
    expect(state.maxCombo).toBe(1);
    expect(state.counts.perfect).toBe(1);
    expect(state.resolved).toBe(1);
    expect(state.notes[0]!.judged).toBe(true);
  });

  it('reports good and ok grades for larger offsets', () => {
    const base = start(3);
    const first = base.notes[0]!;
    const good = dispatchKeys(tickKeys(base, first.timeMs + 80).state, { type: 'hit', lane: first.lane });
    expect(good.events[0]).toMatchObject({ type: 'hit', grade: 'good', offsetMs: 80, points: 72 });
    const ok = dispatchKeys(tickKeys(base, first.timeMs - 140).state, { type: 'hit', lane: first.lane });
    expect(ok.events[0]).toMatchObject({ type: 'hit', grade: 'ok', offsetMs: -140, points: 42 });
  });

  it('auto-misses notes that pass the late window and resets combo', () => {
    let state = start(4);
    const first = state.notes[0]!;
    state = tickKeys(state, first.timeMs).state;
    state = dispatchKeys(state, { type: 'hit', lane: first.lane }).state;
    expect(state.combo).toBe(1);
    const second = state.notes[1]!;
    const step = tickKeys(state, second.timeMs - state.timeMs + 190);
    state = step.state;
    expect(step.events.some((e) => e.type === 'miss' && e.noteId === second.id && !e.stray)).toBe(true);
    expect(state.combo).toBe(0);
    expect(state.counts.miss).toBe(1);
    expect(state.resolved).toBe(2);
  });

  it('counts a stray tap as a miss without consuming a note', () => {
    let state = start(5);
    const first = state.notes[0]!;
    const emptyLane = (first.lane + 1) % KEYS_LANES;
    const step = dispatchKeys(state, { type: 'hit', lane: emptyLane });
    state = step.state;
    expect(step.events[0]).toMatchObject({ type: 'miss', noteId: null, stray: true, lane: emptyLane });
    expect(state.counts.miss).toBe(1);
    expect(state.resolved).toBe(0);
    expect(state.notes.some((n) => n.judged)).toBe(false);
    expect(dispatchKeys(state, { type: 'hit', lane: 9 }).events).toEqual([]);
  });
});

describe('kernel-keys full run', () => {
  it('autoplays a whole chart to a perfect over event', () => {
    let state = start(6);
    const total = state.totalNotes;
    for (const note of state.notes) {
      const delta = note.timeMs - state.timeMs;
      expect(delta).toBeGreaterThanOrEqual(0);
      state = tickKeys(state, delta).state;
      const step = dispatchKeys(state, { type: 'hit', lane: note.lane });
      state = step.state;
      expect(step.events[0]).toMatchObject({ type: 'hit', grade: 'perfect' });
    }
    expect(state.resolved).toBe(total);
    expect(state.counts.perfect).toBe(total);
    const done = tickKeys(state, state.endMs - state.timeMs + 1);
    state = done.state;
    expect(state.status).toBe('over');
    const over = done.events.find((e) => e.type === 'over');
    expect(over).toMatchObject({ type: 'over', maxCombo: total, accuracy: 1, totalNotes: total });
    expect(state.score).toBeGreaterThan(total * 100);
    expect(state.counts).toEqual({ perfect: total, good: 0, ok: 0, miss: 0 });
    expect(tickKeys(state, 100).events).toEqual([]);
    expect(dispatchKeys(state, { type: 'hit', lane: 0 }).events).toEqual([]);
  });

  it('lets all notes lapse to finish the session with a miss-only score', () => {
    let state = start(7);
    const step = tickKeys(state, state.endMs + 1);
    state = step.state;
    expect(state.status).toBe('over');
    expect(state.counts.miss).toBe(state.totalNotes);
    expect(state.score).toBe(0);
    expect(state.combo).toBe(0);
    expect(step.events.filter((e) => e.type === 'miss')).toHaveLength(state.totalNotes);
    expect(step.events.at(-1)?.type).toBe('over');
  });
});