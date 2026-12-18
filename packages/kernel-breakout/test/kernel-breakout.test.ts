import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  BALL_R,
  BASE_PADDLE_W,
  COLS,
  LIVES,
  PADDLE_Y,
  ROWS,
  WIDE_FACTOR,
  WORLD_H,
  WORLD_W,
  brickRect,
  createBreakoutState,
  effectivePaddleW,
  kernelBreakout,
  layoutBrickCount,
  normalizeConfigBreakout,
  type Ball,
  type Brick,
  type CommandBreakout,
  type ConfigBreakout,
  type StateBreakout,
} from '../src';

const tick = (state: StateBreakout, dtMs: number) => kernelBreakout.tick!(state, dtMs);

function mk(seed = 7, config: ConfigBreakout = {}): StateBreakout {
  return kernelBreakout.createInitialState(seed, config);
}

function launch(seed = 7, config: ConfigBreakout = {}): StateBreakout {
  const s = mk(seed, config);
  return kernelBreakout.dispatch(s, { type: 'launch' }).state;
}

function withBall(state: StateBreakout, patch: Partial<Ball>, extra: Partial<StateBreakout> = {}): StateBreakout {
  const ball = state.balls[0] as Ball;
  const next: StateBreakout = {
    ...state,
    status: 'playing',
    paddle: { ...state.paddle, x: WORLD_W / 2, targetX: WORLD_W / 2 },
    balls: [{ ...ball, attached: false, vx: 0, vy: 0, ...patch }],
    drops: [],
    ...extra,
  };
  return next;
}

describe('kernel-breakout config & setup', () => {
  it('normalizes config and defaults', () => {
    expect(normalizeConfigBreakout()).toEqual({ layout: 'classic', speed: 'normal', powerups: true });
    expect(normalizeConfigBreakout({ layout: 'diamond', speed: 'hard', powerups: false })).toEqual({
      layout: 'diamond',
      speed: 'hard',
      powerups: false,
    });
    const bad = normalizeConfigBreakout({ layout: 'nope' as never, speed: 'warp' as never });
    expect(bad.layout).toBe('classic');
    expect(bad.speed).toBe('normal');
  });

  it('deals a full classic board, ready state with 3 lives and an attached ball', () => {
    const s = mk(1);
    expect(s.status).toBe('ready');
    expect(s.lives).toBe(LIVES);
    expect(s.score).toBe(0);
    expect(s.bricks).toHaveLength(COLS * ROWS);
    expect(s.bricks).toHaveLength(layoutBrickCount('classic'));
    expect(s.balls).toHaveLength(1);
    expect(s.balls[0]?.attached).toBe(true);
    expect(s.balls[0]?.y).toBe(PADDLE_Y - BALL_R);
    expect(s.balls[0]?.x).toBe(s.paddle.x);
    expect(s.paddle.w).toBe(BASE_PADDLE_W);
    expect(createBreakoutState(1).bricks).toHaveLength(60);
    // classic rows: tougher on top
    const top = s.bricks.find((b) => b.row === 0 && b.col === 0);
    const bottom = s.bricks.find((b) => b.row === ROWS - 1 && b.col === 0);
    expect(top?.hp).toBe(3);
    expect(bottom?.hp).toBe(1);
  });

  it('diamond and fortress layouts have fewer bricks and stay inside the world', () => {
    const diamond = mk(1, { layout: 'diamond' });
    const fortress = mk(1, { layout: 'fortress' });
    expect(diamond.bricks.length).toBe(layoutBrickCount('diamond'));
    expect(fortress.bricks.length).toBe(layoutBrickCount('fortress'));
    expect(diamond.bricks.length).toBeLessThan(COLS * ROWS);
    expect(fortress.bricks.length).toBeLessThan(COLS * ROWS);
    // diamond narrows toward the top/bottom edges
    expect(diamond.bricks.filter((b) => b.row === 0).length).toBeLessThan(diamond.bricks.filter((b) => b.row === 2).length);
    // fortress is hollow: no brick in (row 1, col 4) or (row 2, col 1)
    expect(fortress.bricks.some((b) => b.row === 1 && b.col === 4)).toBe(false);
    expect(fortress.bricks.some((b) => b.row === 2 && b.col === 1)).toBe(false);
    // core cell at (2,4) exists with hp 2, border at (0,0) hp 3
    expect(fortress.bricks.find((b) => b.row === 2 && b.col === 4)?.hp).toBe(2);
    expect(fortress.bricks.find((b) => b.row === 0 && b.col === 0)?.hp).toBe(3);
    for (const b of [...diamond.bricks, ...fortress.bricks]) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(WORLD_W);
      expect(b.y + b.h).toBeLessThan(WORLD_H);
    }
    // uniform geometry between rows
    const r = brickRect(0, 0);
    expect(r.x).toBeGreaterThan(0);
    expect(r.y).toBeGreaterThan(40);
  });

  it('movePaddle clamps the target and tick chases it at capped speed', () => {
    const s = mk();
    const hi = kernelBreakout.dispatch(s, { type: 'movePaddle', x: 9999 });
    expect(hi.state.paddle.targetX).toBe(WORLD_W - BASE_PADDLE_W / 2);
    const lo = kernelBreakout.dispatch(s, { type: 'movePaddle', x: -50 });
    expect(lo.state.paddle.targetX).toBe(BASE_PADDLE_W / 2);
    const bad = kernelBreakout.dispatch(s, { type: 'movePaddle', x: Number.NaN });
    expect(bad.events[0]).toEqual({ type: 'invalid', reason: 'range' });

    const moved = kernelBreakout.dispatch(s, { type: 'movePaddle', x: 30 }).state;
    const after = tick(moved, 16);
    // capped step: nowhere near the far-away target in one frame
    expect(after.state.paddle.x).toBeLessThan(moved.paddle.x - 1);
    expect(after.state.paddle.x).toBeGreaterThanOrEqual(BASE_PADDLE_W / 2);
    // attached ball follows the paddle while ready
    expect(after.state.balls[0]?.x).toBe(after.state.paddle.x);
    expect(after.state.status).toBe('ready');
    // eventually reaches target
    let cur = after.state;
    for (let i = 0; i < 120; i++) cur = tick(cur, 16).state;
    expect(cur.paddle.x).toBeCloseTo(cur.paddle.targetX, 3);
  });
});

describe('kernel-breakout launch & ball motion', () => {
  it('launch shoots the ball upward at ball speed', () => {
    const s = mk(3);
    const res = kernelBreakout.dispatch(s, { type: 'launch' });
    expect(res.events).toEqual([{ type: 'launch' }]);
    const ball = res.state.balls[0] as Ball;
    expect(res.state.status).toBe('playing');
    expect(ball.attached).toBe(false);
    expect(ball.vy).toBeLessThan(0);
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(res.state.ballSpeed, 5);
    // launching twice is rejected
    const again = kernelBreakout.dispatch(res.state, { type: 'launch' });
    expect(again.events[0]).toEqual({ type: 'invalid', reason: 'not-ready' });
  });

  it('ball speed follows the difficulty setting', () => {
    const easy = launch(3, { speed: 'easy' });
    const hard = launch(3, { speed: 'hard' });
    expect(easy.ballSpeed).toBeLessThan(hard.ballSpeed);
    expect(Math.hypot(hard.balls[0]!.vx, hard.balls[0]!.vy)).toBeCloseTo(hard.ballSpeed, 5);
  });

  it('tick moves the ball and bounces off the side walls and ceiling', () => {
    const s = withBall(launch(), { x: 200, y: 300, vx: 120, vy: -100 });
    const after = tick(s, 50).state;
    expect(after.balls[0]!.x).toBeGreaterThan(200);
    expect(after.balls[0]!.y).toBeLessThan(300);

    const left = withBall(launch(), { x: BALL_R + 1, y: 300, vx: -300, vy: -20 });
    const lres = tick(left, 16);
    expect(lres.state.balls[0]!.vx).toBeGreaterThan(0);
    expect(lres.state.balls[0]!.x).toBeGreaterThanOrEqual(BALL_R);
    expect(lres.events.some((e) => e.type === 'wall')).toBe(true);

    const right = withBall(launch(), { x: WORLD_W - BALL_R - 1, y: 300, vx: 300, vy: -20 });
    const rres = tick(right, 16);
    expect(rres.state.balls[0]!.vx).toBeLessThan(0);
    expect(rres.state.balls[0]!.x).toBeLessThanOrEqual(WORLD_W - BALL_R);

    const top = withBall(launch(), { x: 180, y: BALL_R + 1, vx: 10, vy: -300 });
    const tres = tick(top, 16);
    expect(tres.state.balls[0]!.vy).toBeGreaterThan(0);
    expect(tres.state.balls[0]!.y).toBeGreaterThanOrEqual(BALL_R);
  });

  it('ball bounces off the paddle with an angle driven by the hit offset', () => {
    const center = withBall(launch(), { x: WORLD_W / 2, y: PADDLE_Y - BALL_R - 2, vx: 0, vy: 300 });
    const cres = tick(center, 16);
    expect(cres.events.some((e) => e.type === 'paddle')).toBe(true);
    const cb = cres.state.balls[0]!;
    expect(cb.vy).toBeLessThan(0);
    expect(Math.abs(cb.vx)).toBeLessThan(1);

    const edge = withBall(launch(), { x: WORLD_W / 2 + BASE_PADDLE_W / 2 - 4, y: PADDLE_Y - BALL_R - 2, vx: 0, vy: 300 });
    const eres = tick(edge, 16);
    const eb = eres.state.balls[0]!;
    expect(eb.vy).toBeLessThan(0);
    expect(eb.vx).toBeGreaterThan(50);
    expect(Math.hypot(eb.vx, eb.vy)).toBeCloseTo(300, 3);
  });
});

describe('kernel-breakout bricks, scoring and power-ups', () => {
  it('hitting a brick damages it, flips the ball and scores; destroying it removes it', () => {
    const base = mk(2);
    const target = base.bricks[base.bricks.length - 1] as Brick; // bottom row, hp 1
    const dummyRect = brickRect(9, 0);
    const dummy: Brick = { ...target, id: 9999, col: 9, row: 0, x: dummyRect.x, y: dummyRect.y, w: dummyRect.w, h: dummyRect.h };
    const justBelow = withBall(
      base,
      { x: target.x + target.w / 2, y: target.y + target.h + BALL_R - 1, vx: 0, vy: -260 },
      { bricks: [target, dummy] },
    );
    const res = tick(justBelow, 16);
    const hit = res.events.find((e) => e.type === 'brick');
    expect(hit).toMatchObject({ type: 'brick', brickId: target.id, destroyed: true, gained: 10 * target.hpMax });
    expect(res.state.score).toBe(10 * target.hpMax);
    expect(res.state.bricksBroken).toBe(1);
    expect(res.state.bricks.some((b) => b.id === target.id)).toBe(false);
    expect(res.state.balls[0]!.vy).toBeGreaterThan(0);

    // a 3-hp brick survives two hits with +5 each
    const top = base.bricks.find((b) => b.row === 0 && b.col === 0) as Brick;
    const bottomRect = brickRect(9, ROWS - 1);
    const dummy2: Brick = { ...top, id: 9998, col: 9, row: ROWS - 1, x: bottomRect.x, y: bottomRect.y, w: bottomRect.w, h: bottomRect.h, hp: 1, hpMax: 1 };
    let cur = withBall(base, { x: top.x + top.w / 2, y: top.y + top.h + BALL_R - 1, vx: 0, vy: -260 }, { bricks: [top, dummy2] });
    const one = tick(cur, 16);
    const first = one.events.find((e) => e.type === 'brick');
    expect(first).toMatchObject({ destroyed: false, gained: 5 });
    expect(one.state.bricks.find((b) => b.id === top.id)?.hp).toBe(2);
    cur = withBall(one.state, { x: top.x + top.w / 2, y: top.y + top.h + BALL_R - 1, vx: 0, vy: -260 });
    const two = tick(cur, 16);
    const second = two.events.find((e) => e.type === 'brick');
    expect(second).toMatchObject({ destroyed: false, gained: 5 });
    expect(two.state.bricks.find((b) => b.id === top.id)?.hp).toBe(1);
    expect(two.state.score).toBe(10);
  });

  it('clearing the last brick wins and locks commands', () => {
    const base = mk(5);
    const brick = base.bricks[base.bricks.length - 1] as Brick;
    const s = withBall(base, { x: brick.x + brick.w / 2, y: brick.y + brick.h + BALL_R - 1, vx: 0, vy: -260 }, { bricks: [{ ...brick, hp: 1, hpMax: 1 }] });
    const res = tick(s, 16);
    expect(res.state.status).toBe('won');
    expect(res.events.some((e) => e.type === 'win')).toBe(true);
    expect(kernelBreakout.isTerminal(res.state)).toBe(true);
    expect(kernelBreakout.score(res.state)).toBe(res.state.score);
    const rejected = kernelBreakout.dispatch(res.state, { type: 'launch' });
    expect(rejected.events[0]).toEqual({ type: 'invalid', reason: 'finished' });
    expect(tick(res.state, 16).state).toBe(res.state);
  });

  it('losing the ball costs a life and resets to a ready serve; last life loses the game', () => {
    const s = withBall(launch(), { x: 180, y: WORLD_H + BALL_R - 1, vx: 0, vy: 300 });
    const res = tick(s, 16);
    expect(res.events.some((e) => e.type === 'lifeLost' && e.lives === LIVES - 1)).toBe(true);
    expect(res.state.status).toBe('ready');
    expect(res.state.lives).toBe(LIVES - 1);
    expect(res.state.balls).toHaveLength(1);
    expect(res.state.balls[0]?.attached).toBe(true);
    expect(res.state.balls[0]?.y).toBe(PADDLE_Y - BALL_R);

    const last = withBall(launch(), { x: 180, y: WORLD_H + BALL_R - 1, vx: 0, vy: 300 }, { lives: 1 });
    const lres = tick(last, 16);
    expect(lres.state.status).toBe('lost');
    expect(lres.events.some((e) => e.type === 'lose')).toBe(true);
    expect(kernelBreakout.isTerminal(lres.state)).toBe(true);
  });

  it('wide drop widens the paddle temporarily and expires after WIDE_MS', () => {
    const s = mk(4);
    const drop = { id: 900, kind: 'wide' as const, x: s.paddle.x, y: PADDLE_Y - 4, w: 16, h: 16, vy: 0 };
    const caught = tick({ ...s, status: 'playing', balls: [{ ...s.balls[0]!, attached: false, vx: 0, vy: -10, y: 200 }], drops: [drop] }, 16);
    expect(caught.events.some((e) => e.type === 'drop' && e.kind === 'wide')).toBe(true);
    expect(caught.state.paddleWideMs).toBeGreaterThan(0);
    expect(caught.state.paddle.w).toBeCloseTo(BASE_PADDLE_W * WIDE_FACTOR, 5);
    expect(effectivePaddleW(caught.state)).toBe(caught.state.paddle.w);
    expect(caught.state.drops).toHaveLength(0);

    // after the timer runs out the paddle shrinks back
    let cur = caught.state;
    for (let i = 0; i < 700 && cur.paddleWideMs > 0; i++) {
      cur = tick(cur, 16).state;
      // keep the ball from falling out by parking it mid-air with zero velocity
      if (cur.balls[0] && cur.status === 'playing') cur = { ...cur, balls: [{ ...cur.balls[0], x: 180, y: 150, vx: 0, vy: 0 }] };
    }
    expect(cur.paddleWideMs).toBe(0);
    expect(cur.paddle.w).toBe(BASE_PADDLE_W);
  });

  it('multi drop spawns extra balls and drops below the floor expire', () => {
    const s = mk(4);
    const drop = { id: 901, kind: 'multi' as const, x: s.paddle.x, y: PADDLE_Y - 4, w: 16, h: 16, vy: 0 };
    const res = tick(
      { ...s, status: 'playing', balls: [{ ...s.balls[0]!, attached: false, vx: 60, vy: -280, x: 180, y: 300 }], drops: [drop] },
      16,
    );
    expect(res.events.some((e) => e.type === 'drop' && e.kind === 'multi')).toBe(true);
    expect(res.state.balls).toHaveLength(3);
    expect(new Set(res.state.balls.map((b) => b.id)).size).toBe(3);
    const srcSpeed = Math.hypot(60, -280);
    for (const b of res.state.balls) expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(srcSpeed, 3);
    // cap: at MAX_BALLS the drop yields no new balls
    const full = tick(
      { ...s, status: 'playing', balls: Array.from({ length: 4 }, (_, i) => ({ ...s.balls[0]!, id: 500 + i, attached: false, vx: 60, vy: -280, x: 180, y: 300 })), drops: [drop] },
      16,
    );
    expect(full.state.balls).toHaveLength(4);

    // below-floor drop is discarded
    const gone = tick(
      { ...s, status: 'playing', balls: [{ ...s.balls[0]!, attached: false, vx: 0, vy: -10, x: 180, y: 300 }], drops: [{ ...drop, x: 10, y: WORLD_H + 10 }] },
      16,
    );
    expect(gone.state.drops).toHaveLength(0);
  });

  it('destroyed bricks can spawn a fallback drop deterministically from the seeded rng', () => {
    // find a seed whose first rng.next() is below DROP_CHANCE
    let good = -1;
    for (let seed = 0; seed < 500; seed++) {
      if (new Rng(seed).next() < 0.1) {
        good = seed;
        break;
      }
    }
    expect(good).toBeGreaterThanOrEqual(0);
    const base = mk(good);
    const brick = base.bricks[base.bricks.length - 1] as Brick;
    const farRect = brickRect(9, 0);
    const far: Brick = { ...brick, id: 9997, col: 9, row: 0, x: farRect.x, y: farRect.y, w: farRect.w, h: farRect.h, hp: 3, hpMax: 3 };
    const s: StateBreakout = {
      ...withBall(base, { x: brick.x + brick.w / 2, y: brick.y + brick.h + BALL_R - 1, vx: 0, vy: -260 }, { bricks: [brick, far] }),
      rngState: good,
      powerups: true,
    };
    const res = tick(s, 16);
    expect(res.state.drops).toHaveLength(1);
    expect(['wide', 'multi']).toContain(res.state.drops[0]?.kind);
    expect(res.state.drops[0]?.vy).toBeGreaterThan(0);

    // with power-ups disabled no drop appears
    const off = tick({ ...s, powerups: false }, 16);
    expect(off.state.drops).toHaveLength(0);
  });
});

describe('kernel-breakout determinism', () => {
  it('same seed & commands give the same checksum; different seeds diverge after launch', () => {
    const run = (seed: number): StateBreakout => {
      let s = mk(seed, { layout: 'classic' });
      s = kernelBreakout.dispatch(s, { type: 'movePaddle', x: 140 }).state;
      s = tick(s, 16).state;
      s = kernelBreakout.dispatch(s, { type: 'launch' }).state;
      for (let i = 0; i < 30; i++) s = tick(s, 16).state;
      return s;
    };
    const a = run(11);
    const b = run(11);
    expect(kernelBreakout.checksum(a)).toBe(kernelBreakout.checksum(b));
    expect(kernelBreakout.checksum(a)).not.toBe(kernelBreakout.checksum(run(12)));
    // versioned identity
    expect(kernelBreakout.id).toBe('breakout');
    expect(kernelBreakout.mode).toBe('real-time');
    expect(kernelBreakout.version).toBeTruthy();
  });

  it('invalid tick args and unknown commands are safe', () => {
    const s = mk();
    expect(tick(s, 0).state).toBe(s);
    expect(tick(s, -5).state).toBe(s);
    expect(tick(s, Number.NaN).state).toBe(s);
    const unknown = kernelBreakout.dispatch(s, { type: 'nope' } as unknown as CommandBreakout);
    expect(unknown.events[0]).toEqual({ type: 'invalid', reason: 'range' });
  });
});

