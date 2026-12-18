import { describe, expect, it } from 'vitest';
import {
  createStateSimon,
  dispatchSimon,
  normalizeConfigSimon,
  simonLitMs,
  simonSpeedMs,
  type StateSimon,
} from '../src/index';

function toInput(s: StateSimon): StateSimon {
  return dispatchSimon(s, { type: 'ready' }).state;
}

describe('kernel-simon', () => {
  it('normalizes config and scales playback speed', () => {
    expect(normalizeConfigSimon()).toEqual({ timbre: 'wood', pace: 'calm' });
    expect(normalizeConfigSimon({ timbre: 'bubble', pace: 'brisk' })).toEqual({ timbre: 'bubble', pace: 'brisk' });
    expect(normalizeConfigSimon({ timbre: 'x', pace: 'y' })).toEqual({ timbre: 'wood', pace: 'calm' });
    const calm = { timbre: 'wood' as const, pace: 'calm' as const };
    const brisk = { timbre: 'wood' as const, pace: 'brisk' as const };
    expect(simonSpeedMs(brisk)).toBeLessThan(simonSpeedMs(calm));
    expect(simonLitMs(brisk)).toBeLessThan(simonLitMs(calm));
  });

  it('generates a deterministic two-pad opening sequence', () => {
    const a = createStateSimon(101);
    const b = createStateSimon(101);
    expect(a.sequence).toEqual(b.sequence);
    expect(a.sequence.length).toBe(2);
    expect(a.sequence.every((p) => p >= 0 && p < 4)).toBe(true);
    expect(a.phase).toBe('show');
  });

  it('ignores input while the sequence is being shown and accepts ready', () => {
    const s = createStateSimon(5);
    const ignored = dispatchSimon(s, { type: 'input', pad: s.sequence[0]! });
    expect(ignored.events).toEqual([]);
    expect(ignored.state.index).toBe(0);
    const ready = dispatchSimon(s, { type: 'ready' });
    expect(ready.state.phase).toBe('input');
    expect(ready.state.index).toBe(0);
  });

  it('clears a round, appends a pad and awards a point', () => {
    let s = toInput(createStateSimon(7));
    const first = dispatchSimon(s, { type: 'input', pad: s.sequence[0]! });
    expect(first.events[0]!.type).toBe('hit');
    expect(first.state.index).toBe(1);
    s = first.state;
    const cleared = dispatchSimon(s, { type: 'input', pad: s.sequence[1]! });
    expect(cleared.events[0]).toEqual({ type: 'cleared', score: 1, nextLength: 3 });
    expect(cleared.state.score).toBe(1);
    expect(cleared.state.phase).toBe('show');
    expect(cleared.state.sequence.length).toBe(3);
    expect(cleared.state.index).toBe(0);
  });

  it('ends the run on a wrong pad', () => {
    const s = toInput(createStateSimon(9));
    const wrongPad = (s.sequence[0]! + 1) % 4;
    const res = dispatchSimon(s, { type: 'input', pad: wrongPad });
    expect(res.state.phase).toBe('over');
    expect(res.events[0]!.type).toBe('wrong');
    expect(dispatchSimon(res.state, { type: 'ready' }).events).toEqual([]);
  });

  it('ignores out-of-range pads', () => {
    const s = toInput(createStateSimon(9));
    expect(dispatchSimon(s, { type: 'input', pad: 9 }).events).toEqual([]);
    expect(dispatchSimon(s, { type: 'input', pad: -1 }).events).toEqual([]);
  });
});