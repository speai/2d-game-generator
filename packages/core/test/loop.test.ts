import { describe, expect, it } from 'vitest';
import { GameLoop, type LoopHost } from '../src/loop';

class FakeHost implements LoopHost {
  nowMs = 0;
  private queue = new Map<number, () => void>();
  private nextId = 1;

  now(): number {
    return this.nowMs;
  }

  requestFrame(cb: () => void): number {
    const id = this.nextId++;
    this.queue.set(id, cb);
    return id;
  }

  cancelFrame(id: number): void {
    this.queue.delete(id);
  }

  step(ms: number): void {
    this.nowMs += ms;
    const callbacks = [...this.queue.values()];
    this.queue.clear();
    for (const cb of callbacks) cb();
  }
}

function makeLoop() {
  const host = new FakeHost();
  const updates: number[] = [];
  const renders: number[] = [];
  const loop = new GameLoop(
    {
      update: (dt) => updates.push(dt),
      render: (alpha) => renders.push(alpha),
    },
    { fixedStepMs: 10, maxFrameMs: 100, maxStepsPerFrame: 4 },
    host,
  );
  return { host, loop, updates, renders };
}

describe('GameLoop', () => {
  it('runs fixed steps and reports an interpolation alpha', () => {
    const { host, loop, updates, renders } = makeLoop();
    loop.start();
    host.step(25);
    expect(updates).toEqual([10, 10]);
    expect(renders).toHaveLength(1);
    expect(renders[0]).toBeCloseTo(0.5);

    host.step(5);
    expect(updates).toEqual([10, 10, 10]);
    expect(renders[1]).toBeCloseTo(0);
  });

  it('clamps long frames and caps steps per frame', () => {
    const { host, loop, updates, renders } = makeLoop();
    loop.start();
    host.step(1000); // clamped to 100ms => 4 steps max (40ms), remainder dropped
    expect(updates).toEqual([10, 10, 10, 10]);
    expect(renders).toHaveLength(1);
    expect(renders[0]).toBeCloseTo(0);
  });

  it('pause stops simulation without accumulating time; resume continues cleanly', () => {
    const { host, loop, updates } = makeLoop();
    loop.start();
    loop.pause();
    host.step(60);
    expect(updates).toEqual([]);

    loop.resume();
    host.step(15);
    expect(updates).toEqual([10]);
  });

  it('stop cancels pending frames', () => {
    const { host, loop, updates } = makeLoop();
    loop.start();
    host.step(10);
    expect(updates).toHaveLength(1);
    loop.stop();
    host.step(50);
    expect(updates).toHaveLength(1);
  });

  it('advance() can drive the loop without a host', () => {
    const updates: number[] = [];
    const loop = new GameLoop(
      { update: (dt) => updates.push(dt) },
      { fixedStepMs: 5, maxFrameMs: 25, maxStepsPerFrame: 2 },
    );
    loop.advance(12);
    expect(updates).toEqual([5, 5]);
    loop.advance(4);
    expect(updates).toEqual([5, 5, 5]);
  });
});