import { describe, expect, it } from 'vitest';
import {
  TILES_COUNT_LABELS,
  TILES_LANES,
  TILES_LANE_ARROWS,
  TILES_LANE_LABELS,
  TILES_MODES,
  TILES_SONGS,
  TILES_SPEEDS,
  createStateRhythmTiles,
  dispatchRhythmTiles,
  normalizeConfigRhythmTiles,
  rhythmTilesChart,
  rhythmTilesProgress,
  rhythmTilesSignature,
  rhythmTilesSummary,
  type StateRhythmTiles,
  type TilesEvent,
  type TilesMode,
  type TilesSong,
  type TilesSpeed,
} from '../src/index';

function autoPerfect(song: TilesSong, speed: TilesSpeed, mode: TilesMode): { state: StateRhythmTiles; events: TilesEvent[] } {
  let s = createStateRhythmTiles(42, { song, speed, mode });
  const events: TilesEvent[] = [];
  for (let i = 0; i < 40000 && s.phase === 'playing'; i += 1) {
    let r = dispatchRhythmTiles(s, { type: 'tick', ms: 5 });
    s = r.state;
    events.push(...r.events);
    if (s.phase !== 'playing') break;
    for (const n of s.notes) {
      if (n.status === 'pending' && Math.abs(n.atMs - s.timeMs) <= 5) {
        const pr = dispatchRhythmTiles(s, { type: 'press', lane: n.lane });
        s = pr.state;
        events.push(...pr.events);
        if (n.kind === 'tap') {
          const rr = dispatchRhythmTiles(s, { type: 'release', lane: n.lane });
          s = rr.state;
          events.push(...rr.events);
        }
      }
    }
    for (const h of [...s.activeHolds]) {
      if (s.timeMs >= h.endMs) {
        const rr = dispatchRhythmTiles(s, { type: 'release', lane: h.lane });
        s = rr.state;
        events.push(...rr.events);
      }
    }
  }
  return { state: s, events };
}

describe('@games/kernel-rhythm-tiles', () => {
  it('normalizes config, exposes four lanes and three distinct song charts with chords and holds', () => {
    expect(normalizeConfigRhythmTiles({ song: 'rocket', speed: 'turbo', mode: 'challenge' })).toEqual({
      song: 'rocket',
      speed: 'turbo',
      mode: 'challenge',
    });
    expect(normalizeConfigRhythmTiles({ song: 'bad', speed: 'x', mode: 'x' })).toEqual({
      song: 'aurora',
      speed: 'standard',
      mode: 'practice',
    });
    expect(TILES_LANES).toBe(4);
    expect(TILES_LANE_LABELS).toEqual(['D', 'F', 'J', 'K']);
    expect(TILES_LANE_ARROWS.length).toBe(4);
    expect(TILES_COUNT_LABELS.miss).toBe('漏接');
    expect(Object.keys(TILES_SONGS)).toEqual(['aurora', 'pulse', 'rocket']);
    expect(TILES_SPEEDS.relaxed.travelMs).toBeGreaterThan(TILES_SPEEDS.standard.travelMs);
    expect(TILES_SPEEDS.standard.travelMs).toBeGreaterThan(TILES_SPEEDS.turbo.travelMs);
    for (const song of ['aurora', 'pulse', 'rocket'] as TilesSong[]) {
      const chart = rhythmTilesChart(song);
      expect(chart.length).toBeGreaterThan(20);
      expect(chart.some((n) => n.kind === 'hold')).toBe(true);
      expect(chart.every((n) => n.lane >= 0 && n.lane < TILES_LANES)).toBe(true);
      const times = new Map<number, number>();
      for (const n of chart) times.set(n.atMs, (times.get(n.atMs) ?? 0) + 1);
      expect([...times.values()].some((v) => v > 1)).toBe(true);
    }
    const p1 = rhythmTilesChart('pulse');
    const p2 = rhythmTilesChart('pulse');
    expect(p1).toEqual(p2);
    expect(p1).not.toEqual(rhythmTilesChart('rocket'));
  });

  it('auto-perfect clears all three songs in every speed and mode with S rank and full combo', () => {
    for (const song of ['aurora', 'pulse', 'rocket'] as TilesSong[]) {
      for (const speed of ['relaxed', 'standard', 'turbo'] as TilesSpeed[]) {
        for (const mode of ['practice', 'challenge'] as TilesMode[]) {
          const { state, events } = autoPerfect(song, speed, mode);
          const sum = rhythmTilesSummary(state);
          expect(state.phase, `${song}/${speed}/${mode}`).toBe('done');
          expect(state.endedReason).toBe('complete');
          expect(sum.cleared).toBe(true);
          expect(sum.accuracy).toBe(100);
          expect(sum.rank).toBe('S');
          expect(sum.fullCombo).toBe(true);
          expect(sum.allPerfect).toBe(true);
          expect(sum.counts.miss).toBe(0);
          expect(sum.counts.perfect).toBe(state.notes.length);
          expect(events.some((e) => e.type === 'done' && e.cleared)).toBe(true);
          expect(events.some((e) => e.type === 'hold-end')).toBe(true);
          expect(rhythmTilesProgress(state)).toBe(1);
        }
      }
    }
  });

  it('drops hearts on miss only in challenge and ends the run at zero hearts', () => {
    const practice = autoPerfect('aurora', 'standard', 'practice');
    expect(practice.state.hearts).toBe(3);
    let s = createStateRhythmTiles(1, { song: 'aurora', speed: 'standard', mode: 'challenge' });
    const seen: TilesEvent['type'][] = [];
    for (let i = 0; i < 400 && s.phase === 'playing'; i += 1) {
      const r = dispatchRhythmTiles(s, { type: 'tick', ms: 100 });
      s = r.state;
      for (const e of r.events) seen.push(e.type);
    }
    expect(s.phase).toBe('done');
    expect(s.endedReason).toBe('no-hearts');
    expect(s.hearts).toBe(0);
    expect(seen.filter((t) => t === 'miss').length).toBe(3);
    expect(seen).toContain('heart');
    const sum = rhythmTilesSummary(s);
    expect(sum.cleared).toBe(false);
    expect(sum.fullCombo).toBe(false);
  });

  it('rejects stray taps, ignores invalid lanes and keeps signature stable', () => {
    let s = createStateRhythmTiles(4, { song: 'pulse', speed: 'turbo', mode: 'practice' });
    expect(rhythmTilesSignature(s)).toBe('pulse:turbo:practice');
    expect(TILES_MODES.challenge.failOnMiss).toBe(true);
    expect(TILES_MODES.practice.failOnMiss).toBe(false);
    let r = dispatchRhythmTiles(s, { type: 'press', lane: 0 });
    s = r.state;
    expect(r.events.some((e) => e.type === 'stray')).toBe(true);
    expect(s.strayTaps).toBe(1);
    r = dispatchRhythmTiles(s, { type: 'press', lane: 9 });
    expect(r.events.some((e) => e.type === 'invalid')).toBe(true);
    r = dispatchRhythmTiles(s, { type: 'tick', ms: -5 });
    expect(r.events.some((e) => e.type === 'invalid')).toBe(true);
    r = dispatchRhythmTiles(s, { type: 'release', lane: 2 });
    expect(r.events).toEqual([]);
    const endState = autoPerfect('aurora', 'standard', 'practice').state;
    expect(dispatchRhythmTiles(endState, { type: 'tick', ms: 16 }).events).toEqual([]);
  });
});