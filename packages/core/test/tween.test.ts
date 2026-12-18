import { describe, expect, it } from 'vitest';
import { ease } from '../src/easing';
import { Tweens } from '../src/tween';

describe('Tweens', () => {
  it('to() interpolates numeric properties and completes', () => {
    const tweens = new Tweens();
    const box = { x: 0, y: 10 };
    let completed = false;
    tweens.to(box, { x: 100, y: 20 }, 100, { ease: ease.linear, onComplete: () => (completed = true) });

    tweens.update(50);
    expect(box.x).toBeCloseTo(50);
    expect(box.y).toBeCloseTo(15);
    expect(completed).toBe(false);

    tweens.update(50);
    expect(box.x).toBe(100);
    expect(box.y).toBe(20);
    expect(completed).toBe(true);
    expect(tweens.size).toBe(0);
  });

  it('honours delay and clears once finished', () => {
    const tweens = new Tweens();
    let t = -1;
    const handle = tweens.add(100, (eased) => (t = eased), { delay: 50, ease: ease.linear });

    tweens.update(40);
    expect(t).toBe(-1);
    expect(handle.done).toBe(false);

    tweens.update(20);
    expect(t).toBeCloseTo(0.1);

    tweens.update(200);
    expect(t).toBe(1);
    expect(handle.done).toBe(true);
    expect(tweens.size).toBe(0);
  });

  it('cancel() prevents further updates and completion callbacks', () => {
    const tweens = new Tweens();
    const box = { x: 0 };
    let completed = false;
    const handle = tweens.to(box, { x: 10 }, 100, { ease: ease.linear, onComplete: () => (completed = true) });
    tweens.update(50);
    handle.cancel();
    tweens.update(100);
    expect(box.x).toBeCloseTo(5);
    expect(completed).toBe(false);
    expect(handle.done).toBe(true);
  });

  it('clear() cancels everything', () => {
    const tweens = new Tweens();
    tweens.add(100, () => {});
    tweens.add(100, () => {});
    tweens.clear();
    expect(tweens.size).toBe(0);
  });

  it('easing curves hit their endpoints', () => {
    for (const [name, fn] of Object.entries(ease)) {
      expect(fn(0), `${name}(0)`).toBeCloseTo(0, 5);
      expect(fn(1), `${name}(1)`).toBeCloseTo(1, 5);
    }
  });
});