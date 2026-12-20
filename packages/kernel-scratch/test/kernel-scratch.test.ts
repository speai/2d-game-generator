import { describe, expect, it } from 'vitest';
import {
  SCRATCH_COLS,
  SCRATCH_H,
  SCRATCH_RADIUS,
  SCRATCH_ROWS,
  SCRATCH_SCENES,
  SCRATCH_SCENE_ORDER,
  SCRATCH_TARGET,
  SCRATCH_W,
  createStateScratch,
  dispatchScratch,
  normalizeConfigScratch,
  scratchPercent,
  scratchTargetPercent,
  tickScratch,
} from '../src/index';

/** Scrubs a full-width raster over the stage until the kernel ends or a guard trips. */
function sweep(state = createStateScratch(1, { scene: 'starry' })) {
  let cur = state;
  let guard = 0;
  for (let y = 12; y <= SCRATCH_H - 12 && cur.status === 'playing' && guard < 200; y += 28) {
    for (let x = 12; x <= SCRATCH_W - 12 && cur.status === 'playing' && guard < 200; x += 28) {
      cur = dispatchScratch(cur, { type: 'scrub', x, y }).state;
      guard++;
    }
  }
  return cur;
}

describe('@games/kernel-scratch — 配置与初始状态', () => {
  it('normalizes scene with starry fallback', () => {
    expect(normalizeConfigScratch(null)).toEqual({ scene: 'starry' });
    expect(normalizeConfigScratch({ scene: 'coast' })).toEqual({ scene: 'coast' });
    expect(normalizeConfigScratch({ scene: 'garden' }).scene).toBe('garden');
    expect(normalizeConfigScratch({ scene: 'moon' }).scene).toBe('starry');
  });

  it('starts with an empty 24×32 mask and three original scene definitions', () => {
    const state = createStateScratch(42, { scene: 'coast' });
    expect(state.status).toBe('playing');
    expect(state.cols).toBe(SCRATCH_COLS);
    expect(state.rows).toBe(SCRATCH_ROWS);
    expect(state.mask.length).toBe(SCRATCH_COLS * SCRATCH_ROWS);
    expect(state.mask.every((v) => v === 0)).toBe(true);
    expect(state.total).toBe(768);
    expect(state.revealed).toBe(0);
    expect(state.coverage).toBe(0);
    expect(state.target).toBe(SCRATCH_TARGET);
    expect(scratchPercent(state)).toBe(0);
    expect(scratchTargetPercent(state)).toBe(82);
    expect(SCRATCH_SCENE_ORDER.length).toBe(3);
    for (const id of SCRATCH_SCENE_ORDER) {
      expect(SCRATCH_SCENES[id].name.length).toBeGreaterThan(0);
      expect(SCRATCH_SCENES[id].hint.length).toBeGreaterThan(0);
    }
  });
});

describe('@games/kernel-scratch — 涂抹与进度', () => {
  it('reveals mask cells on a single scrub and reports coverage', () => {
    const start = createStateScratch(1, { scene: 'starry' });
    const step = dispatchScratch(start, { type: 'scrub', x: SCRATCH_W / 2, y: SCRATCH_H / 2 });
    // A 30px-radius disc is ~60px across on a 15×16px cell grid → roughly a dozen cells.
    expect(step.state.revealed).toBeGreaterThan(6);
    expect(step.state.revealed).toBeLessThan(20);
    expect(step.state.coverage).toBeGreaterThan(0);
    expect(step.state.coverage).toBeLessThan(0.05);
    expect(step.state.strokes).toBe(1);
    expect(step.state.lastAdded).toBe(step.state.revealed);
    expect(step.events[0]).toMatchObject({ type: 'scrub', added: step.state.revealed, strokes: 1 });
  });

  it('does not mutate the previous state and ignores duplicate scrub positions for stroke count', () => {
    const start = createStateScratch(1, { scene: 'starry' });
    const first = dispatchScratch(start, { type: 'scrub', x: 180, y: 260 });
    expect(start.mask.every((v) => v === 0)).toBe(true);
    const again = dispatchScratch(first.state, { type: 'scrub', x: 180, y: 260 });
    expect(again.state.revealed).toBe(first.state.revealed);
    expect(again.state.strokes).toBe(1);
    expect(again.events[0]).toMatchObject({ type: 'scrub', added: 0 });
  });

  it('interpolates strokes between previous and current pointer positions', () => {
    const start = createStateScratch(1, { scene: 'coast' });
    const step = dispatchScratch(start, {
      type: 'scrub',
      fromX: 20,
      fromY: 260,
      x: 340,
      y: 260,
      radius: 24,
    });
    // 320px long × 48px wide capsule sampled at cell centres → 2 full rows plus end caps.
    expect(step.state.revealed).toBeGreaterThan(36);
    // Every mask cell along the midline band should be covered — no gaps from a fast swipe.
    const middleRow = Math.floor(SCRATCH_ROWS / 2);
    for (let c = 1; c < SCRATCH_COLS - 1; c++) {
      expect(step.state.mask[middleRow * SCRATCH_COLS + c]).toBe(1);
    }
  });

  it('clamps pointer coordinates to the stage and enforces the radius bounds', () => {
    const start = createStateScratch(1, { scene: 'garden' });
    // Radius 2 is clamped to 6px and the pointer is clamped to the (0,0) corner: too small to reach any cell centre.
    const a = dispatchScratch(start, { type: 'scrub', x: -500, y: -500, radius: 2 });
    expect(a.state.revealed).toBe(0);
    expect(a.state.strokes).toBe(0);
    // The default 30px brush at the same corner does reach the corner cells, but only a handful.
    const corner = dispatchScratch(start, { type: 'scrub', x: -500, y: -500 });
    expect(corner.state.revealed).toBeGreaterThan(0);
    expect(corner.state.revealed).toBeLessThan(12);
    // Radius 9999 is clamped to 120px: a big blob, not the whole stage.
    const b = dispatchScratch(start, { type: 'scrub', x: 180, y: 260, radius: 9999 });
    expect(b.state.coverage).toBeGreaterThan(0.15);
    expect(b.state.coverage).toBeLessThan(0.35);
    expect(b.state.status).toBe('playing');
  });

  it('ends exactly once when coverage reaches the target and stops accepting scrubs', () => {
    const start = createStateScratch(1, { scene: 'starry' });
    let state = start;
    let doneCount = 0;
    for (let y = 12; y <= SCRATCH_H - 12 && state.status === 'playing'; y += 28) {
      for (let x = 12; x <= SCRATCH_W - 12 && state.status === 'playing'; x += 28) {
        const step = dispatchScratch(state, { type: 'scrub', x, y, radius: 90 });
        state = step.state;
        doneCount += step.events.filter((e) => e.type === 'done').length;
      }
    }
    expect(state.status).toBe('done');
    expect(doneCount).toBe(1);
    expect(state.coverage).toBeGreaterThanOrEqual(SCRATCH_TARGET);
    expect(state.coverage).toBeLessThan(1);
    expect(scratchPercent(state)).toBeGreaterThanOrEqual(82);
    const after = dispatchScratch(state, { type: 'scrub', x: 10, y: 10, radius: 90 });
    expect(after.events).toEqual([]);
    expect(after.state.mask).toEqual(state.mask);
  });

  it('a full raster sweep restores the scene before running out of grid', () => {
    const end = sweep();
    expect(end.status).toBe('done');
    expect(end.elapsedMs).toBe(0);
    expect(end.strokes).toBeGreaterThan(10);
  });
});

describe('@games/kernel-scratch — 计时', () => {
  it('tickScratch accumulates elapsed time while playing and freezes after done', () => {
    let state = createStateScratch(3, { scene: 'starry' });
    state = tickScratch(state, 400);
    state = tickScratch(state, 600);
    expect(state.elapsedMs).toBe(1000);
    expect(tickScratch(state, -50).elapsedMs).toBe(1000);
    expect(tickScratch(state, NaN).elapsedMs).toBe(1000);
    let done = state;
    for (let y = 12; y <= SCRATCH_H - 12 && done.status === 'playing'; y += 28) {
      for (let x = 12; x <= SCRATCH_W - 12 && done.status === 'playing'; x += 28) {
        done = dispatchScratch(done, { type: 'scrub', x, y }).state;
      }
    }
    expect(done.status).toBe('done');
    expect(tickScratch(done, 500).elapsedMs).toBe(1000);
  });

  it('exposes the default brush radius as a positive logical-pixel constant', () => {
    expect(SCRATCH_RADIUS).toBeGreaterThanOrEqual(20);
    expect(SCRATCH_RADIUS).toBeLessThanOrEqual(60);
  });
});