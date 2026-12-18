import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/events';
import { classifySwipe } from '../src/gesture';
import { fnv1a } from '../src/hash';

describe('EventBus', () => {
  it('supports on / off / once', () => {
    const bus = new EventBus<{ hit: number; done: void }>();
    const hits: number[] = [];
    const off = bus.on('hit', (n) => hits.push(n));
    bus.emit('hit', 1);
    off();
    bus.emit('hit', 2);

    let onceCount = 0;
    bus.once('done', () => onceCount++);
    bus.emit('done', undefined);
    bus.emit('done', undefined);
    expect(hits).toEqual([1]);
    expect(onceCount).toBe(1);
  });
});

describe('classifySwipe', () => {
  it('classifies dominant axis swipes', () => {
    expect(classifySwipe({ x: 0, y: 0 }, { x: 60, y: 10 })).toBe('right');
    expect(classifySwipe({ x: 0, y: 0 }, { x: -60, y: 10 })).toBe('left');
    expect(classifySwipe({ x: 0, y: 0 }, { x: 5, y: 80 })).toBe('down');
    expect(classifySwipe({ x: 0, y: 0 }, { x: -5, y: -80 })).toBe('up');
  });

  it('ignores movement below the threshold', () => {
    expect(classifySwipe({ x: 0, y: 0 }, { x: 10, y: 10 }, 24)).toBeNull();
  });
});

describe('fnv1a', () => {
  it('is stable and differentiates input', () => {
    expect(fnv1a('hello')).toBe(fnv1a('hello'));
    expect(fnv1a('hello')).not.toBe(fnv1a('hello!'));
    expect(fnv1a('')).toMatch(/^[0-9a-f]{8}$/);
  });
});