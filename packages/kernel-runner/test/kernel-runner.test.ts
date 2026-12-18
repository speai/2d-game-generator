import { describe, expect, it } from 'vitest';
import {
  BASE_SPEED,
  BIRD_H,
  BIRD_W,
  BIRD_Y,
  BLOCK_H,
  BLOCK_W,
  COIN_POINTS,
  DOUBLE_VY,
  DENSITY_MULTIPLIER,
  GROUND_Y,
  JUMP_VY,
  PLAYER_H,
  PLAYER_X,
  SLIDE_H,
  SLIDE_MS,
  SPEED_MULTIPLIER,
  SPIKE_H,
  SPIKE_W,
  kernelRunner,
  normalizeConfigRunner,
  playerRect,
  speedAt,
  type EventRunner,
  type RunnerObstacle,
  type StateRunner,
} from '../src';

function run(state: StateRunner, ms: number, dt = 1000 / 60) {
  let s = state;
  const events: EventRunner[] = [];
  let t = 0;
  while (t < ms - 1e-9) {
    const step = Math.min(dt, ms - t);
    const r = kernelRunner.tick!(s, step);
    s = r.state;
    events.push(...r.events);
    t += step;
  }
  return { state: s, events };
}

function quiet(s: StateRunner, patch: Partial<StateRunner> = {}): StateRunner {
  return { ...s, nextObstacleInPx: 99999, nextCoinInPx: 99999, ...patch };
}

function spike(id: number, x: number): RunnerObstacle {
  return { id, kind: 'spike', x, y: GROUND_Y - SPIKE_H, w: SPIKE_W, h: SPIKE_H };
}

function block(id: number, x: number): RunnerObstacle {
  return { id, kind: 'block', x, y: GROUND_Y - BLOCK_H, w: BLOCK_W, h: BLOCK_H };
}

function bird(id: number, x: number): RunnerObstacle {
  return { id, kind: 'bird', x, y: BIRD_Y, w: BIRD_W, h: BIRD_H };
}

describe('kernel-runner', () => {
  it('creates a deterministic initial state standing on the ground', () => {
    const a = kernelRunner.createInitialState(7, {});
    const b = kernelRunner.createInitialState(7, {});
    expect(a).toEqual(b);
    expect(kernelRunner.checksum(a)).toBe(kernelRunner.checksum(b));
    expect(a.status).toBe('playing');
    expect(a.py).toBe(GROUND_Y);
    expect(a.onGround).toBe(true);
    expect(a.jumps).toBe(0);
    expect(a.slideMs).toBe(0);
    expect(a.speedPx).toBe(BASE_SPEED);
    expect(a.score).toBe(0);
    expect(a.obstacles).toHaveLength(0);
    expect(a.nextObstacleInPx).toBe(460);
    expect(kernelRunner.mode).toBe('real-time');
  });

  it('normalizes config defaults and presets', () => {
    expect(normalizeConfigRunner()).toEqual({
      speed: 'normal',
      density: 'normal',
      doubleJump: true,
      speedMul: 1,
      densityMul: 1,
    });
    expect(normalizeConfigRunner({ speed: 'easy', density: 'sparse', doubleJump: false })).toEqual({
      speed: 'easy',
      density: 'sparse',
      doubleJump: false,
      speedMul: SPEED_MULTIPLIER.easy,
      densityMul: DENSITY_MULTIPLIER.sparse,
    });
    expect(normalizeConfigRunner({ speed: 'hard', density: 'dense' })).toMatchObject({
      speedMul: SPEED_MULTIPLIER.hard,
      densityMul: DENSITY_MULTIPLIER.dense,
      doubleJump: true,
    });
  });

  it('jumps, allows one double jump, and rejects a third', () => {
    const s0 = quiet(kernelRunner.createInitialState(1, {}));
    const j1 = kernelRunner.dispatch(s0, { type: 'jump' });
    expect(j1.events).toEqual([{ type: 'jump', double: false }]);
    expect(j1.state.onGround).toBe(false);
    expect(j1.state.vy).toBe(JUMP_VY);
    expect(j1.state.jumps).toBe(1);
    const j2 = kernelRunner.dispatch(j1.state, { type: 'jump' });
    expect(j2.events).toEqual([{ type: 'jump', double: true }]);
    expect(j2.state.vy).toBe(DOUBLE_VY);
    expect(j2.state.jumps).toBe(2);
    const j3 = kernelRunner.dispatch(j2.state, { type: 'jump' });
    expect(j3.events).toEqual([]);
    expect(j3.state).toBe(j2.state);
  });

  it('disables the double jump when configured', () => {
    const s0 = quiet(kernelRunner.createInitialState(2, { doubleJump: false }));
    const j1 = kernelRunner.dispatch(s0, { type: 'jump' });
    const j2 = kernelRunner.dispatch(j1.state, { type: 'jump' });
    expect(j2.events).toEqual([]);
    expect(j2.state).toBe(j1.state);
    expect(j2.state.jumps).toBe(1);
  });

  it('arcs up and lands back on the ground', () => {
    const s0 = quiet(kernelRunner.createInitialState(3, {}));
    const jumped = kernelRunner.dispatch(s0, { type: 'jump' }).state;
    let s = jumped;
    let minPy = s.py;
    for (let i = 0; i < 60 && !s.onGround; i++) {
      s = kernelRunner.tick!(s, 1000 / 60).state;
      minPy = Math.min(minPy, s.py);
    }
    expect(minPy).toBeLessThan(GROUND_Y - 90);
    expect(s.onGround).toBe(true);
    expect(s.py).toBe(GROUND_Y);
    expect(s.vy).toBe(0);
    expect(s.jumps).toBe(0);
    expect(playerRect(jumped).h).toBe(PLAYER_H);
  });

  it('slides on the ground for SLIDE_MS and can fast-fall from the air', () => {
    const s0 = quiet(kernelRunner.createInitialState(4, {}));
    const sl = kernelRunner.dispatch(s0, { type: 'slide' });
    expect(sl.events).toEqual([{ type: 'slide' }]);
    expect(sl.state.slideMs).toBe(SLIDE_MS);
    expect(sl.state.onGround).toBe(true);
    const slidingRect = playerRect(sl.state);
    expect(slidingRect.h).toBe(SLIDE_H);
    expect(slidingRect.y).toBe(GROUND_Y - SLIDE_H);
    const half = run(sl.state, 300).state;
    expect(half.slideMs).toBeGreaterThan(0);
    expect(half.slideMs).toBeLessThan(SLIDE_MS);
    expect(playerRect(half).h).toBe(SLIDE_H);
    const done = run(half, 300).state;
    expect(done.slideMs).toBe(0);
    expect(playerRect(done).h).toBe(PLAYER_H);

    const jumped = kernelRunner.dispatch(s0, { type: 'jump' }).state;
    const dive = kernelRunner.dispatch(jumped, { type: 'slide' });
    expect(dive.events).toEqual([{ type: 'slide' }]);
    expect(dive.state.vy).toBeGreaterThanOrEqual(900);
    expect(dive.state.slideMs).toBe(SLIDE_MS);
  });

  it('scrolls forward, tracks distance-based score, and speeds up over time', () => {
    const s0 = quiet(kernelRunner.createInitialState(5, {}));
    const oneSec = run(s0, 1000);
    expect(oneSec.state.distance).toBeGreaterThan(295);
    expect(oneSec.state.distance).toBeLessThan(320);
    expect(oneSec.state.score).toBe(Math.floor(oneSec.state.distance / 10));
    expect(oneSec.state.speedPx).toBeGreaterThan(BASE_SPEED);
    expect(oneSec.state.speedPx).toBe(speedAt(oneSec.state.elapsedMs, 1));

    const late = run(s0, 20000).state;
    expect(late.speedPx).toBeGreaterThan(340);
    const easy = run(quiet(kernelRunner.createInitialState(5, { speed: 'easy' })), 20000).state;
    const normal = late;
    const hard = run(quiet(kernelRunner.createInitialState(5, { speed: 'hard' })), 20000).state;
    expect(easy.speedPx).toBeLessThan(normal.speedPx);
    expect(normal.speedPx).toBeLessThan(hard.speedPx);
    expect(speedAt(1_000_000, 1)).toBeCloseTo(BASE_SPEED * 1.85, 5);
  });

  it('spawns obstacles ahead with safe gaps and unlocks birds after 5 seconds', () => {
    let s = kernelRunner.createInitialState(9, {});
    const spawns: Array<{ kind: string; elapsed: number; distance: number }> = [];
    for (let i = 0; i < 2400 && s.status === 'playing'; i++) {
      // Simple bot: jump ground obstacles, slide under birds.
      const nearest = s.obstacles
        .filter((o) => o.x + o.w > PLAYER_X && o.x < 260)
        .sort((a, b) => a.x - b.x)[0];
      if (nearest) {
        const gap = nearest.x - (PLAYER_X + 30);
        if (nearest.kind === 'bird' && gap < 84 && gap > -20 && s.slideMs <= 0) {
          s = kernelRunner.dispatch(s, { type: 'slide' }).state;
        } else if (nearest.kind !== 'bird' && s.onGround && gap < 40 && gap > 14) {
          s = kernelRunner.dispatch(s, { type: 'jump' }).state;
        }
      }
      const elapsedBefore = s.elapsedMs;
      const r = kernelRunner.tick!(s, 1000 / 60);
      for (const ev of r.events) {
        if (ev.type === 'spawn') {
          spawns.push({ kind: ev.kind, elapsed: elapsedBefore, distance: r.state.distance });
        }
      }
      s = r.state;
    }
    expect(spawns.length).toBeGreaterThanOrEqual(2);
    for (const sp of spawns) {
      expect(['spike', 'block', 'bird']).toContain(sp.kind);
      if (sp.kind === 'bird') expect(sp.elapsed).toBeGreaterThanOrEqual(5000);
    }
    for (let i = 1; i < spawns.length; i++) {
      const gap = (spawns[i] as { distance: number }).distance - (spawns[i - 1] as { distance: number }).distance;
      expect(gap).toBeGreaterThan(170);
    }
  });

  it('ends the run on hitting a ground obstacle', () => {
    const s0 = quiet(kernelRunner.createInitialState(11, {}), { obstacles: [spike(1, 90)] });
    const res = kernelRunner.tick!(s0, 16);
    expect(res.state.status).toBe('lost');
    expect(res.events[0]).toEqual({ type: 'hit', kind: 'spike', x: expect.any(Number) });
    expect(res.events[1]).toMatchObject({ type: 'lose', score: res.state.score });
    expect(kernelRunner.isTerminal(res.state)).toBe(true);
    expect(kernelRunner.score(res.state)).toBe(res.state.score);
    expect(kernelRunner.dispatch(res.state, { type: 'jump' }).events).toEqual([{ type: 'invalid', reason: 'finished' }]);
    expect(kernelRunner.tick!(res.state, 16).state).toBe(res.state);

    const blockState = quiet(kernelRunner.createInitialState(11, {}), { obstacles: [block(1, 90)] });
    expect(kernelRunner.tick!(blockState, 16).state.status).toBe('lost');
  });

  it('bird hits a standing runner but passes a sliding runner', () => {
    const standing = quiet(kernelRunner.createInitialState(12, {}), { obstacles: [bird(1, 90)] });
    const r1 = kernelRunner.tick!(standing, 16);
    expect(r1.state.status).toBe('lost');
    expect(r1.events[0]).toMatchObject({ type: 'hit', kind: 'bird' });

    const sliding = quiet(kernelRunner.createInitialState(12, {}), { obstacles: [bird(1, 90)], slideMs: 600 });
    const r2 = kernelRunner.tick!(sliding, 16);
    expect(r2.state.status).toBe('playing');
    expect(r2.state.obstacles[0]!.x).toBeLessThan(90);
  });

  it('a jump clears a spike underneath', () => {
    const s0 = quiet(kernelRunner.createInitialState(13, {}), {
      py: GROUND_Y - 100,
      vy: 0,
      onGround: false,
      jumps: 1,
      slideMs: 0,
      obstacles: [spike(1, 90)],
    });
    const res = kernelRunner.tick!(s0, 16);
    expect(res.state.status).toBe('playing');
    expect(res.state.py).toBeGreaterThan(GROUND_Y - 100);
  });

  it('collects coins for bonus points', () => {
    const s0 = quiet(kernelRunner.createInitialState(14, {}), {
      coinItems: [{ id: 1, x: 100, y: 470 }],
    });
    const res = kernelRunner.tick!(s0, 16);
    expect(res.state.status).toBe('playing');
    expect(res.state.coinItems).toHaveLength(0);
    expect(res.state.coins).toBe(1);
    expect(res.state.coinScore).toBe(COIN_POINTS);
    expect(res.state.score).toBe(Math.floor(res.state.distance / 10) + COIN_POINTS);
    const coinEv = res.events.find((e) => e.type === 'coin') as { gained: number; score: number };
    expect(coinEv.gained).toBe(50);
    expect(coinEv.score).toBe(res.state.score);
  });

  it('off-screen obstacles and coins are pruned', () => {
    const s0 = quiet(kernelRunner.createInitialState(15, {}), {
      obstacles: [{ id: 1, kind: 'spike', x: -80, y: GROUND_Y - SPIKE_H, w: SPIKE_W, h: SPIKE_H }],
      coinItems: [{ id: 2, x: -50, y: 400 }],
    });
    const res = kernelRunner.tick!(s0, 16);
    expect(res.state.obstacles).toHaveLength(0);
    expect(res.state.coinItems).toHaveLength(0);
  });

  it('ignores invalid tick deltas', () => {
    const s = kernelRunner.createInitialState(16, {});
    for (const dt of [0, -16, Number.NaN, Number.POSITIVE_INFINITY]) {
      const res = kernelRunner.tick!(s, dt);
      expect(res.state).toBe(s);
      expect(res.events).toEqual([]);
    }
  });

  it('replays deterministically for identical seeds and inputs', () => {
    function script(): StateRunner {
      let s = kernelRunner.createInitialState(2025, {});
      for (let i = 0; i < 400; i++) {
        if (i === 50 || i === 120) s = kernelRunner.dispatch(s, { type: 'jump' }).state;
        if (i === 52) s = kernelRunner.dispatch(s, { type: 'jump' }).state;
        if (i === 260) s = kernelRunner.dispatch(s, { type: 'slide' }).state;
        const r = kernelRunner.tick!(s, 1000 / 60);
        s = r.state;
        if (s.status !== 'playing') break;
      }
      return s;
    }
    const a = script();
    const b = script();
    expect(kernelRunner.checksum(a)).toBe(kernelRunner.checksum(b));
    expect(a.score).toBe(b.score);
    expect(a.py).toBe(b.py);
    expect(a.obstacles.map((o) => o.id)).toEqual(b.obstacles.map((o) => o.id));
    expect(PLAYER_X).toBe(84);
  });
});