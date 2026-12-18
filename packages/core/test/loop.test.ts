import { describe, expect, it } from 'vitest';
import { GameLoop, bindVisibilityPause, type LoopHost, type LoopVisibilityDocument } from '../src/loop';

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

class FakeDoc implements LoopVisibilityDocument {
  hidden = false;
  visibilityState = 'visible';
  private readonly listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, listener: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  count(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
  dispatch(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.visibilityState = hidden ? 'hidden' : 'visible';
    this.dispatch('visibilitychange');
  }
}

describe('bindVisibilityPause', () => {
  it('pauses on hidden and resumes on visible without simulating hidden time', () => {
    const { host, loop, updates } = makeLoop();
    const doc = new FakeDoc();
    const events: string[] = [];
    const detach = bindVisibilityPause(loop, doc, {
      onHide: () => events.push('hide'),
      onShow: () => events.push('show'),
    });
    loop.start();
    host.step(10);
    expect(updates).toHaveLength(1);

    doc.setHidden(true);
    expect(loop.paused).toBe(true);
    host.step(1000); // hidden time ignored
    expect(updates).toHaveLength(1);

    doc.setHidden(false);
    expect(loop.paused).toBe(false);
    host.step(5); // no catch-up burst: only the new 5ms counts
    expect(updates).toHaveLength(1);
    host.step(10);
    expect(updates).toHaveLength(2);
    expect(events).toEqual(['hide', 'show']);
    expect(doc.count('visibilitychange')).toBe(1);
    detach();
    expect(doc.count('visibilitychange')).toBe(0);
    expect(doc.count('pagehide')).toBe(0);
    expect(doc.count('pageshow')).toBe(0);
  });

  it('handles pagehide/pageshow and ignores pagehide while already paused', () => {
    const { host, loop, updates } = makeLoop();
    const doc = new FakeDoc();
    bindVisibilityPause(loop, doc);
    loop.start();
    doc.dispatch('pagehide');
    expect(loop.paused).toBe(true);
    host.step(500);
    expect(updates).toHaveLength(0);
    doc.dispatch('pageshow');
    expect(loop.paused).toBe(false);
    host.step(10);
    expect(updates).toHaveLength(1);
  });

  it('never auto-resumes a loop paused manually', () => {
    const { loop, updates, host } = makeLoop();
    const doc = new FakeDoc();
    bindVisibilityPause(loop, doc);
    loop.start();
    loop.pause();
    doc.setHidden(true);
    doc.setHidden(false);
    expect(loop.paused).toBe(true);
    host.step(20);
    expect(updates).toHaveLength(0);
  });

  it('starts paused when the document is already hidden at bind time', () => {
    const { loop, updates, host } = makeLoop();
    const doc = new FakeDoc();
    doc.setHidden(true);
    loop.start();
    bindVisibilityPause(loop, doc);
    host.step(50);
    expect(updates).toHaveLength(0);
    doc.setHidden(false);
    host.step(10);
    expect(updates).toHaveLength(1);
  });

  it('is a no-op when no document exists', () => {
    const { loop } = makeLoop();
    const detach = bindVisibilityPause(loop, null);
    expect(() => detach()).not.toThrow();
  });
});