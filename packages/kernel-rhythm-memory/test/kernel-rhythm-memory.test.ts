import { describe, expect, it } from 'vitest';
import {
  createStateMemory,
  dispatchMemory,
  normalizeConfigMemory,
  memoryLitMs,
  memorySpeedMs,
  type StateMemory,
} from '../src/index';

function toInput(s: StateMemory): StateMemory {
  return dispatchMemory(s, { type: 'ready' }).state;
}

describe('kernel-rhythm-memory', () => {
  it('normalizes config and scales playback speed', () => {
    expect(normalizeConfigMemory()).toEqual({ timbre: 'wood', pace: 'calm' });
    expect(normalizeConfigMemory({ timbre: 'bubble', pace: 'brisk' })).toEqual({ timbre: 'bubble', pace: 'brisk' });
    expect(normalizeConfigMemory({ timbre: 'x', pace: 'y' })).toEqual({ timbre: 'wood', pace: 'calm' });
    const calm = { timbre: 'wood' as const, pace: 'calm' as const };
    const brisk = { timbre: 'wood' as const, pace: 'brisk' as const };
    expect(memorySpeedMs(brisk)).toBeLessThan(memorySpeedMs(calm));
    expect(memoryLitMs(brisk)).toBeLessThan(memoryLitMs(calm));
  });

  it('generates a deterministic two-pad opening sequence', () => {
    const a = createStateMemory(101);
    const b = createStateMemory(101);
    expect(a.sequence).toEqual(b.sequence);
    expect(a.sequence.length).toBe(2);
    expect(a.sequence.every((p) => p >= 0 && p < 4)).toBe(true);
    expect(a.phase).toBe('show');
  });

  it('ignores input while the sequence is being shown and accepts ready', () => {
    const s = createStateMemory(5);
    const ignored = dispatchMemory(s, { type: 'input', pad: s.sequence[0]! });
    expect(ignored.events).toEqual([]);
    expect(ignored.state.index).toBe(0);
    const ready = dispatchMemory(s, { type: 'ready' });
    expect(ready.state.phase).toBe('input');
    expect(ready.state.index).toBe(0);
  });

  it('clears a round, appends a pad and awards a point', () => {
    let s = toInput(createStateMemory(7));
    const first = dispatchMemory(s, { type: 'input', pad: s.sequence[0]! });
    expect(first.events[0]!.type).toBe('hit');
    expect(first.state.index).toBe(1);
    s = first.state;
    const cleared = dispatchMemory(s, { type: 'input', pad: s.sequence[1]! });
    expect(cleared.events[0]).toEqual({ type: 'cleared', score: 1, nextLength: 3 });
    expect(cleared.state.score).toBe(1);
    expect(cleared.state.phase).toBe('show');
    expect(cleared.state.sequence.length).toBe(3);
    expect(cleared.state.index).toBe(0);
  });

  it('ends the run on a wrong pad', () => {
    const s = toInput(createStateMemory(9));
    const wrongPad = (s.sequence[0]! + 1) % 4;
    const res = dispatchMemory(s, { type: 'input', pad: wrongPad });
    expect(res.state.phase).toBe('over');
    expect(res.events[0]!.type).toBe('wrong');
    expect(dispatchMemory(res.state, { type: 'ready' }).events).toEqual([]);
  });

  it('ignores out-of-range pads', () => {
    const s = toInput(createStateMemory(9));
    expect(dispatchMemory(s, { type: 'input', pad: 9 }).events).toEqual([]);
    expect(dispatchMemory(s, { type: 'input', pad: -1 }).events).toEqual([]);
  });
});