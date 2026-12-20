import { describe, expect, it } from 'vitest';
import {
  TOWER_BASE_X,
  TOWER_BASE_Y,
  TOWER_BLOCK_H,
  TOWER_BLOCK_W,
  TOWER_CRANE_BLOCK_TOP,
  TOWER_CRANE_MAX_X,
  TOWER_CRANE_MIN_X,
  TOWER_MAX_BLOCKS,
  createStateTower,
  dispatchTower,
  normalizeConfigTower,
  tickTower,
  towerKernel,
  towerLean,
  towerTopBlock,
  towerTuning,
  type StateTower,
  type TowerEvent,
} from '../src/index';

const STEP = 1000 / 60;

function runUntilAim(state: StateTower, maxFrames = 300): { state: StateTower; events: TowerEvent[] } {
  let cur = state;
  const events: TowerEvent[] = [];
  let guard = 0;
  while (cur.phase === 'fall' && guard++ < maxFrames) {
    const r = tickTower(cur, STEP);
    cur = r.state;
    events.push(...r.events);
  }
  expect(guard).toBeLessThan(maxFrames);
  return { state: cur, events };
}

/** Drop the block at an exact crane x, bypassing the swing timing. */
function dropAt(state: StateTower, x: number): { state: StateTower; events: TowerEvent[] } {
  const staged: StateTower = { ...state, blocks: state.blocks.map((b) => ({ ...b })), craneX: x, phase: 'aim', fall: null };
  const dropped = dispatchTower(staged, { type: 'drop' });
  expect(dropped.state.phase).toBe('fall');
  const run = runUntilAim(dropped.state);
  return { state: run.state, events: [...dropped.events, ...run.events] };
}

describe('kernel-tower', () => {
  it('normalizes config and computes standard / strict tuning', () => {
    expect(normalizeConfigTower(null)).toEqual({ difficulty: 'normal', mode: 'standard' });
    expect(normalizeConfigTower({ difficulty: 'hard', mode: 'strict' })).toEqual({ difficulty: 'hard', mode: 'strict' });
    expect(normalizeConfigTower({ difficulty: 'x', mode: 'y' })).toEqual({ difficulty: 'normal', mode: 'standard' });
    expect(towerTuning('normal', 'standard')).toEqual({ speed: 176, perfectWindow: 7, maxLean: 60, overlapMin: 20, scoreMult: 1 });
    expect(towerTuning('normal', 'strict')).toEqual({ speed: 187, perfectWindow: 5, maxLean: 49, overlapMin: 24, scoreMult: 1.5 });
    expect(towerTuning('hard', 'strict').perfectWindow).toBe(3);
    expect(towerTuning('easy', 'standard').perfectWindow).toBe(10);
  });

  it('starts with a base block, swinging crane and clean counters', () => {
    const s = createStateTower(42, { difficulty: 'easy', mode: 'standard' });
    expect(s.status).toBe('playing');
    expect(s.phase).toBe('aim');
    expect(s.blocks).toHaveLength(1);
    expect(s.blocks[0]).toMatchObject({ x: TOWER_BASE_X, y: TOWER_BASE_Y, w: 176, h: 40 });
    expect(s.blockCount).toBe(0);
    expect(s.score).toBe(0);
    expect(s.lean).toBe(0);
    expect(s.craneX).toBeGreaterThanOrEqual(TOWER_CRANE_MIN_X);
    expect(s.craneX).toBeLessThan(TOWER_CRANE_MIN_X + 60);
    expect(s.craneDir).toBe(1);
    // Different seeds start at different crane offsets.
    expect(createStateTower(1).craneX).not.toBe(createStateTower(40).craneX);
  });

  it('sweeps the crane back and forth and reflects at the rail ends', () => {
    const base = createStateTower(1, { difficulty: 'normal', mode: 'standard' });
    const staged: StateTower = { ...base, craneX: 300, craneDir: 1 };
    const r = tickTower(staged, 100);
    expect(r.state.craneDir).toBe(-1);
    expect(r.state.craneX).toBeLessThan(TOWER_CRANE_MAX_X);
    expect(r.state.craneX).toBeGreaterThan(280);
    const left = tickTower({ ...base, craneX: 60, craneDir: -1 }, 100);
    expect(left.state.craneDir).toBe(1);
    expect(left.state.craneX).toBeGreaterThanOrEqual(60);
  });

  it('scores a centred drop as perfect with a combo and zero lean', () => {
    const s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    const r = dropAt(s, TOWER_BASE_X);
    expect(r.state.status).toBe('playing');
    expect(r.state.phase).toBe('aim');
    expect(r.state.blockCount).toBe(1);
    expect(r.state.blocks).toHaveLength(2);
    expect(towerTopBlock(r.state)).toMatchObject({ x: TOWER_BASE_X, y: TOWER_BASE_Y - TOWER_BLOCK_H, w: TOWER_BLOCK_W, h: TOWER_BLOCK_H, perfect: true });
    expect(r.state.lastPerfect).toBe(true);
    expect(r.state.lastPoints).toBe(34);
    expect(r.state.combo).toBe(1);
    expect(r.state.bestCombo).toBe(1);
    expect(r.state.score).toBe(34);
    expect(r.state.lean).toBe(0);
    expect(r.events.map((e) => e.type)).toEqual(['drop', 'land']);
    const land = r.events[1]!;
    expect(land).toMatchObject({ type: 'land', perfect: true, points: 34, score: 34, blockCount: 1, combo: 1 });
  });

  it('awards base points for a safe non-perfect drop and tracks lean', () => {
    const s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    const r = dropAt(s, TOWER_BASE_X + 12);
    expect(r.state.status).toBe('playing');
    expect(r.state.blockCount).toBe(1);
    expect(r.state.lastPerfect).toBe(false);
    expect(r.state.lastPoints).toBe(10);
    expect(r.state.combo).toBe(0);
    expect(r.state.score).toBe(10);
    expect(r.state.lean).toBeGreaterThan(5);
    expect(r.state.lean).toBeLessThan(10);
    expect(r.state.lean).toBe(towerLean(r.state));
    expect(r.state.lastDx).toBe(12);
  });

  it('strict mode tightens the perfect window and multiplies score by 1.5', () => {
    const base = createStateTower(7, { difficulty: 'normal', mode: 'strict' });
    const near = dropAt(base, TOWER_BASE_X + 6);
    expect(near.state.lastPerfect).toBe(false);
    expect(near.state.lastPoints).toBe(15);
    expect(near.state.score).toBe(15);
    const perfect = dropAt(createStateTower(7, { difficulty: 'normal', mode: 'strict' }), TOWER_BASE_X + 5);
    expect(perfect.state.lastPerfect).toBe(true);
    expect(perfect.state.lastPoints).toBe(51);
    expect(perfect.state.score).toBe(51);
  });

  it('misses the target when overlap is too small and ends the run', () => {
    const s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    const r = dropAt(s, TOWER_BASE_X + 110);
    expect(r.state.status).toBe('done');
    expect(r.state.phase).toBe('done');
    expect(r.state.endedReason).toBe('miss');
    expect(r.state.blockCount).toBe(0);
    expect(r.state.blocks).toHaveLength(1);
    expect(r.events.map((e) => e.type)).toEqual(['drop', 'miss', 'done']);
    const miss = r.events[1]!;
    expect(miss).toMatchObject({ type: 'miss', dx: 110, overlap: 14 });
    expect(r.events[2]).toMatchObject({ type: 'done', reason: 'miss', score: 0, blockCount: 0 });
    // Strict mode misses the same near-edge placement that standard accepts.
    const nearEdgeStrict = dropAt(createStateTower(7, { difficulty: 'normal', mode: 'strict' }), TOWER_BASE_X + 102);
    expect(nearEdgeStrict.state.endedReason).toBe('miss');
    const nearEdgeStandard = dropAt(createStateTower(7, { difficulty: 'normal', mode: 'standard' }), TOWER_BASE_X + 102);
    expect(nearEdgeStandard.state.status).toBe('playing');
    expect(nearEdgeStandard.state.blockCount).toBe(1);
  });

  it('topples when cumulative offsets push the centre of mass past the lean limit', () => {
    let s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    const r1 = dropAt(s, TOWER_BASE_X + 30);
    expect(r1.state.status).toBe('playing');
    expect(r1.state.lean).toBeLessThan(20);
    const r2 = dropAt(r1.state, TOWER_BASE_X + 60);
    expect(r2.state.status).toBe('playing');
    expect(r2.state.lean).toBeGreaterThan(30);
    const r3 = dropAt(r2.state, TOWER_BASE_X + 90);
    expect(r3.state.status).toBe('playing');
    expect(r3.state.lean).toBeCloseTo(59.51, 1);
    expect(r3.state.lean).toBeLessThanOrEqual(towerTuning('normal', 'standard').maxLean);
    const r4 = dropAt(r3.state, TOWER_BASE_X + 120);
    expect(r4.state.status).toBe('done');
    expect(r4.state.endedReason).toBe('topple');
    expect(r4.state.blockCount).toBe(4);
    expect(r4.state.lean).toBeGreaterThan(60);
    expect(r4.events.map((e) => e.type)).toEqual(['drop', 'land', 'topple', 'done']);
    expect(r4.events[2]).toMatchObject({ type: 'topple', maxLean: 60, blockCount: 4 });
    expect(r4.events[3]).toMatchObject({ type: 'done', reason: 'topple', blockCount: 4 });
  });

  it('crowns the tower after ten blocks with a 100-point bonus', () => {
    let s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    let lastEvents: TowerEvent[] = [];
    for (let i = 0; i < TOWER_MAX_BLOCKS; i++) {
      const r = dropAt(s, TOWER_BASE_X);
      s = r.state;
      lastEvents = r.events;
      if (i < TOWER_MAX_BLOCKS - 1) {
        expect(s.status).toBe('playing');
        expect(s.blockCount).toBe(i + 1);
      }
    }
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('crown');
    expect(s.blockCount).toBe(TOWER_MAX_BLOCKS);
    expect(s.bestCombo).toBe(10);
    expect(s.score).toBe(560);
    expect(lastEvents.map((e) => e.type)).toEqual(['drop', 'land', 'crown', 'done']);
    expect(lastEvents[1]).toMatchObject({ type: 'land', perfect: true, points: 50, combo: 10 });
    expect(lastEvents[2]).toMatchObject({ type: 'crown', blockCount: 10, score: 560 });
    expect(lastEvents[3]).toMatchObject({ type: 'done', reason: 'crown', score: 560, blockCount: 10, bestCombo: 10 });
    expect(tickTower(s, STEP).events).toEqual([]);
    expect(dispatchTower(s, { type: 'drop' }).events).toEqual([]);
  });

  it('resets the combo on a non-perfect but safe landing', () => {
    const perfect = dropAt(createStateTower(7, { difficulty: 'normal', mode: 'standard' }), TOWER_BASE_X);
    expect(perfect.state.combo).toBe(1);
    const second = dropAt(perfect.state, TOWER_BASE_X + 12);
    expect(second.state.status).toBe('playing');
    expect(second.state.combo).toBe(0);
    expect(second.state.bestCombo).toBe(1);
    expect(second.state.lastPoints).toBe(10);
    const land = second.events.find((e) => e.type === 'land');
    expect(land).toMatchObject({ type: 'land', perfect: false, combo: 0, points: 10 });
  });

  it('ignores drops while falling or after the run ends', () => {
    let s = createStateTower(7, { difficulty: 'normal', mode: 'standard' });
    s = { ...s, craneX: TOWER_BASE_X };
    const dropped = dispatchTower(s, { type: 'drop' });
    expect(dropped.state.phase).toBe('fall');
    expect(dropped.state.fall).toMatchObject({ x: TOWER_BASE_X, y: TOWER_CRANE_BLOCK_TOP, vy: 0 });
    const during = dispatchTower(dropped.state, { type: 'drop' });
    expect(during.events).toEqual([]);
    expect(during.state.fall).toEqual(dropped.state.fall);
    expect(during.state.phase).toBe('fall');
    expect(tickTower(s, 0).events).toEqual([]);
    // dt is clamped to 50 ms, so a huge frame must not teleport the block to the stack.
    const big = tickTower(dropped.state, 5000);
    expect(big.state.elapsedMs - dropped.state.elapsedMs).toBeLessThanOrEqual(50);
    expect(big.state.phase).toBe('fall');
    const landed = runUntilAim(big.state);
    expect(landed.state.phase).toBe('aim');
    expect(landed.state.blockCount).toBe(1);
  });

  it('is deterministic, checksum-stable and implements the GameKernel contract', () => {
    const play = (seed: number) => {
      let s = createStateTower(seed, { difficulty: 'easy', mode: 'standard' });
      const xs = [180, 196, 174, 188, 180];
      for (const x of xs) {
        if (s.status !== 'playing') break;
        s = dropAt(s, x).state;
      }
      return s;
    };
    const a = play(42);
    const b = play(42);
    expect(a).toEqual(b);
    expect(towerKernel.checksum(a)).toBe(towerKernel.checksum(b));
    expect(towerKernel.id).toBe('arcade-tower');
    expect(towerKernel.mode).toBe('real-time');
    expect(towerKernel.score(a)).toBe(a.score);
    expect(towerKernel.isTerminal(a)).toBe(a.status === 'done');
    const snap = JSON.stringify(a);
    tickTower(a, STEP);
    dispatchTower(a, { type: 'drop' });
    expect(JSON.stringify(a)).toBe(snap);
  });
});