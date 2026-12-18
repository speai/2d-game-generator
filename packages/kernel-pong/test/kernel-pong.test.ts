import { describe, expect, it } from 'vitest';
import {
  PONG_H,
  PONG_W,
  createStatePong,
  dispatchPong,
  normalizeConfigPong,
  tickPong,
  type StatePong,
} from '../src/index';

function launched(seed = 3, raw: Record<string, unknown> = {}): StatePong {
  let s = createStatePong(seed, raw);
  for (let i = 0; i < 12 && s.serveMs > 0; i++) s = tickPong(s, 100).state;
  expect(s.serveMs).toBe(0);
  return s;
}

describe('kernel-pong', () => {
  it('normalizes config with defaults', () => {
    expect(normalizeConfigPong()).toEqual({ ai: 'normal', target: 7 });
    expect(normalizeConfigPong({ ai: 'hard', target: 11 })).toEqual({ ai: 'hard', target: 11 });
    expect(normalizeConfigPong({ ai: 'god', target: 4 })).toEqual({ ai: 'normal', target: 7 });
  });

  it('serves deterministically upward after the countdown', () => {
    const a = launched(42);
    const b = launched(42);
    expect(a.ball.vy).toBeLessThan(0);
    expect(a.ball).toEqual(b.ball);
    expect(Math.hypot(a.ball.vx, a.ball.vy)).toBeGreaterThan(200);
  });

  it('clamps the player paddle inside the table', () => {
    const s = createStatePong(1);
    expect(dispatchPong(s, { type: 'move', x: -500 }).state.playerX).toBeGreaterThan(0);
    expect(dispatchPong(s, { type: 'move', x: 9999 }).state.playerX).toBeLessThan(PONG_W);
  });

  it('scores for the player when the ball exits the top', () => {
    let s = launched(5);
    s = { ...s, ball: { ...s.ball, x: 180, y: 3, vx: 0, vy: -320, r: 6.5 } };
    const res = tickPong(s, 40);
    expect(res.state.playerScore).toBe(1);
    expect(res.state.aiScore).toBe(0);
    expect(res.events.some((e) => e.type === 'point' && e.winner === 'player')).toBe(true);
    expect(res.state.serveMs).toBeGreaterThan(0);
  });

  it('scores for the AI when the ball exits the bottom', () => {
    let s = launched(6);
    s = { ...s, ball: { ...s.ball, x: 300, y: PONG_H - 3, vx: 0, vy: 320, r: 6.5 } };
    const res = tickPong(s, 40);
    expect(res.state.aiScore).toBe(1);
    expect(res.events.some((e) => e.type === 'point' && e.winner === 'ai')).toBe(true);
  });

  it('ends the match once a side reaches the target score', () => {
    let s = launched(8, { target: 7 });
    s = { ...s, playerScore: 6, ball: { ...s.ball, x: 180, y: 3, vx: 0, vy: -320, r: 6.5 } };
    const res = tickPong(s, 40);
    expect(res.state.status).toBe('over');
    expect(res.state.winner).toBe('player');
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
  });

  it('bounces off the player paddle and increments the rally', () => {
    let s = launched(9);
    s = { ...s, playerX: 180, ball: { ...s.ball, x: 190, y: 470, vx: 0, vy: 280, r: 6.5 } };
    const res = tickPong(s, 80);
    expect(res.state.rally).toBeGreaterThanOrEqual(1);
    expect(res.events.some((e) => e.type === 'paddle' && e.seat === 'player')).toBe(true);
    expect(res.state.ball.vy).not.toBe(280);
  });
});