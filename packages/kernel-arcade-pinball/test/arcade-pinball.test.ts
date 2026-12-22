import { describe, expect, it } from 'vitest';
import {
  PINBALL_BALL_R,
  PINBALL_BOUNDS,
  PINBALL_DIFFICULTIES,
  PINBALL_DIFFICULTY_IDS,
  PINBALL_FLIPPER_LENGTH,
  PINBALL_MAX_COMBO,
  PINBALL_TABLES,
  PINBALL_TABLE_IDS,
  createStateArcadePinball,
  dispatchArcadePinball,
  flipperSegments,
  getPinballDifficulty,
  getPinballTable,
  normalizeConfigArcadePinball,
  tickArcadePinball,
  type ArcadePinballEvent,
  type PinballDifficulty,
  type StateArcadePinball,
} from '../src/index';

function quietState(overrides: Partial<StateArcadePinball>): StateArcadePinball {
  const base = createStateArcadePinball(7, { table: 'aurora', difficulty: 'normal' });
  return {
    ...base,
    ball: { x: 180, y: 400, vx: 0, vy: 0 },
    flippers: { left: false, right: false },
    ...overrides,
  };
}

function runFrames(state: StateArcadePinball, frames: number, dt = 1000 / 60): { state: StateArcadePinball; events: ArcadePinballEvent[] } {
  let s = state;
  const events: ArcadePinballEvent[] = [];
  for (let i = 0; i < frames; i++) {
    const res = tickArcadePinball(s, dt);
    s = res.state;
    events.push(...res.events);
  }
  return { state: s, events };
}

describe('@games/kernel-arcade-pinball', () => {
  it('normalizes config and ships two non-overlapping tables and three difficulties', () => {
    expect(normalizeConfigArcadePinball(null)).toEqual({ table: 'aurora', difficulty: 'normal' });
    expect(normalizeConfigArcadePinball({ table: 'candy', difficulty: 'hard' })).toEqual({ table: 'candy', difficulty: 'hard' });
    expect(normalizeConfigArcadePinball({ table: 'x', difficulty: 'y' })).toEqual({ table: 'aurora', difficulty: 'normal' });
    expect(getPinballTable('missing' as 'aurora')).toBe(PINBALL_TABLES.aurora);
    expect(getPinballDifficulty('missing' as PinballDifficulty)).toBe(PINBALL_DIFFICULTIES.normal);
    expect(PINBALL_TABLE_IDS).toHaveLength(2);
    expect(PINBALL_DIFFICULTY_IDS).toHaveLength(3);
    expect(PINBALL_DIFFICULTIES.easy.balls).toBe(5);
    expect(PINBALL_DIFFICULTIES.normal.balls).toBe(4);
    expect(PINBALL_DIFFICULTIES.hard.balls).toBe(3);
    expect(PINBALL_DIFFICULTIES.hard.gravity).toBeGreaterThan(PINBALL_DIFFICULTIES.easy.gravity);
    expect(PINBALL_DIFFICULTIES.hard.flipKick).toBeLessThan(PINBALL_DIFFICULTIES.easy.flipKick);
    for (const id of PINBALL_TABLE_IDS) {
      const table = PINBALL_TABLES[id];
      expect(table.bumpers.length).toBe(6);
      for (const b of table.bumpers) {
        expect(b.x - b.r).toBeGreaterThanOrEqual(PINBALL_BOUNDS.left);
        expect(b.x + b.r).toBeLessThanOrEqual(PINBALL_BOUNDS.right);
        expect(b.y - b.r).toBeGreaterThanOrEqual(PINBALL_BOUNDS.top);
        expect(b.y + b.r).toBeLessThanOrEqual(430);
        expect(b.points).toBeGreaterThan(0);
      }
      for (let i = 0; i < table.bumpers.length; i++) {
        for (let j = i + 1; j < table.bumpers.length; j++) {
          const a = table.bumpers[i]!;
          const b = table.bumpers[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r + 12);
        }
      }
    }
  });

  it('creates a deterministic initial state', () => {
    const a = createStateArcadePinball(12, { table: 'candy', difficulty: 'hard' });
    const b = createStateArcadePinball(12, { table: 'candy', difficulty: 'hard' });
    expect(a).toEqual(b);
    expect(a.ball).toEqual({ x: 180, y: 110, vx: 72, vy: 40 });
    expect(a.ballsLeft).toBe(3);
    expect(a.ballsTotal).toBe(3);
    expect(a.bumperCooldowns).toEqual([0, 0, 0, 0, 0, 0]);
    expect(a.status).toBe('playing');
    expect(a.flippers).toEqual({ left: false, right: false });
  });

  it('toggles flippers and ignores bad or terminal commands', () => {
    const state = createStateArcadePinball(1);
    const left = dispatchArcadePinball(state, { type: 'flip', side: 'left', down: true });
    expect(left.state.flippers).toEqual({ left: true, right: false });
    expect(left.events).toEqual([{ type: 'flip', side: 'left', down: true }]);
    expect(dispatchArcadePinball(left.state, { type: 'flip', side: 'left', down: true }).events).toEqual([]);
    const both = dispatchArcadePinball(left.state, { type: 'setFlippers', left: false, right: true });
    expect(both.state.flippers).toEqual({ left: false, right: true });
    expect(both.events).toEqual([
      { type: 'flip', side: 'left', down: false },
      { type: 'flip', side: 'right', down: true },
    ]);
    expect(dispatchArcadePinball(both.state, { type: 'setFlippers', left: false, right: true }).events).toEqual([]);
    expect(dispatchArcadePinball(state, { type: 'flip', side: 'up' as 'left', down: true }).events).toEqual([]);
    const over = { ...state, status: 'over' as const };
    expect(dispatchArcadePinball(over, { type: 'flip', side: 'left', down: true }).state).toBe(over);
  });

  it('scores the first bumper hit from the natural drop and is deterministic', () => {
    const run = () => {
      const res = runFrames(createStateArcadePinball(3, { table: 'aurora', difficulty: 'normal' }), 40);
      return res;
    };
    const a = run();
    const firstHit = a.events.find((e) => e.type === 'bumper') as Extract<ArcadePinballEvent, { type: 'bumper' }> | undefined;
    expect(firstHit).toBeDefined();
    expect(firstHit).toMatchObject({ type: 'bumper', index: 0, base: 100, points: 100, combo: 1 });
    expect(firstHit!.x).toBeGreaterThan(140);
    expect(firstHit!.x).toBeLessThan(220);
    expect(a.state.bumperHits).toBeGreaterThanOrEqual(1);
    expect(a.state.score).toBeGreaterThanOrEqual(100);
    expect(a.state.maxCombo).toBeGreaterThanOrEqual(1);
    const b = run();
    expect(b.state).toEqual(a.state);
    expect(b.events).toEqual(a.events);
  });

  it('applies the combo multiplier to consecutive bumper hits', () => {
    const state = quietState({
      ball: { x: 180, y: 124, vx: 0, vy: 200 },
      combo: 2,
      comboMs: 1000,
      maxCombo: 2,
      score: 500,
    });
    const res = tickArcadePinball(state, 16);
    const hit = res.events.find((e) => e.type === 'bumper') as Extract<ArcadePinballEvent, { type: 'bumper' }> | undefined;
    expect(hit).toBeDefined();
    expect(hit).toMatchObject({ index: 0, base: 100, points: 300, combo: 3, score: 800 });
    expect(res.state.score).toBe(800);
    expect(res.state.combo).toBe(3);
    expect(res.state.maxCombo).toBe(3);
    expect(res.state.comboMs).toBeGreaterThan(1500);
    expect(res.state.bumperCooldowns[0]).toBeGreaterThan(0);
    // cap at x5
    const capped = tickArcadePinball(
      { ...state, ball: { x: 180, y: 124, vx: 0, vy: 200 }, combo: PINBALL_MAX_COMBO, comboMs: 2000, maxCombo: 5, score: 0 },
      16,
    );
    expect(capped.state.combo).toBe(5);
    expect(capped.state.score).toBe(500);
  });

  it('decays expired combos without scoring', () => {
    const state = quietState({
      ball: { x: 60, y: 400, vx: 0, vy: 0 },
      combo: 3,
      comboMs: 100,
      maxCombo: 3,
      score: 900,
    });
    const res = tickArcadePinball(state, 150);
    expect(res.state.combo).toBe(0);
    expect(res.state.comboMs).toBe(0);
    expect(res.state.score).toBe(900);
    expect(res.events.some((e) => e.type === 'bumper')).toBe(false);
    expect(res.state.maxCombo).toBe(3);
  });

  it('kicks a resting ball upward from both flippers', () => {
    const [leftRest, rightRest] = flipperSegments({ left: false, right: false });
    expect(Math.hypot(leftRest.x2 - leftRest.x1, leftRest.y2 - leftRest.y1)).toBeCloseTo(PINBALL_FLIPPER_LENGTH, 6);
    const [leftUp, rightUp] = flipperSegments({ left: true, right: true });
    expect(leftUp.y2).toBeLessThan(leftRest.y2);
    expect(rightUp.y2).toBeLessThan(rightRest.y2);
    expect(leftUp.x2).toBeGreaterThan(leftRest.x2);

    const leftState = quietState({ ball: { x: 142, y: 446.5, vx: 0, vy: 0 } });
    const pressed = dispatchArcadePinball(leftState, { type: 'flip', side: 'left', down: true }).state;
    const res = tickArcadePinball(pressed, 16);
    expect(res.events.some((e) => e.type === 'kick' && e.side === 'left')).toBe(true);
    expect(res.state.ball.vy).toBeLessThan(-400);
    expect(res.state.ball.y).toBeLessThan(446.5);
    expect(res.state.kicks).toBeGreaterThanOrEqual(1);
    expect(res.state.score).toBe(0);

    const rightState = quietState({ ball: { x: 218, y: 446.5, vx: 0, vy: 0 } });
    const pressedR = dispatchArcadePinball(rightState, { type: 'flip', side: 'right', down: true }).state;
    const resR = tickArcadePinball(pressedR, 16);
    expect(resR.events.some((e) => e.type === 'kick' && e.side === 'right')).toBe(true);
    expect(resR.state.ball.vy).toBeLessThan(-400);
    expect(resR.state.ball.vx).toBeLessThan(0);
  });

  it('drains one ball at a time, respawns alternately, then ends the run', () => {
    let state = quietState({ ball: { x: 180, y: 486, vx: 0, vy: 200 }, ballsLeft: 2, ballsTotal: 2 });
    const first = tickArcadePinball(state, 16);
    expect(first.events).toContainEqual({ type: 'drain', ballsLeft: 1 });
    expect(first.state.ballsLeft).toBe(1);
    expect(first.state.status).toBe('playing');
    expect(first.state.ball).toEqual({ x: 180, y: 110, vx: -72, vy: 40 });
    expect(first.state.ballIndex).toBe(1);
    expect(first.state.flippers).toEqual({ left: false, right: false });
    state = { ...first.state, ball: { x: 180, y: 486, vx: 0, vy: 200 }, flippers: { left: true, right: true } };
    const second = tickArcadePinball(state, 16);
    expect(second.events.map((e) => e.type)).toEqual(['drain', 'over']);
    const over = second.events[1] as Extract<ArcadePinballEvent, { type: 'over' }>;
    expect(over).toMatchObject({ type: 'over', ballsUsed: 2 });
    expect(second.state.status).toBe('over');
    expect(second.state.ballsLeft).toBe(0);
    expect(second.state.flippers).toEqual({ left: false, right: false });
    expect(tickArcadePinball(second.state, 16).state).toBe(second.state);
    expect(tickArcadePinball(state, 0).state).toBe(state);
    expect(tickArcadePinball(state, Number.NaN).state).toBe(state);
  });

  it('conserves balls across a full run and never leaves the field', () => {
    const diff = getPinballDifficulty('hard');
    let state = createStateArcadePinball(5, { table: 'candy', difficulty: 'hard' });
    expect(state.ballsLeft).toBe(diff.balls);
    const startBalls = state.ballsLeft;
    let drains = 0;
    for (let i = 0; i < 3000 && state.status === 'playing'; i++) {
      const res = tickArcadePinball(state, 1000 / 60);
      state = res.state;
      drains += res.events.filter((e) => e.type === 'drain').length;
      expect(state.ball.x).toBeGreaterThanOrEqual(PINBALL_BOUNDS.left + PINBALL_BALL_R - 1e-6);
      expect(state.ball.x).toBeLessThanOrEqual(PINBALL_BOUNDS.right - PINBALL_BALL_R + 1e-6);
      expect(state.ball.y).toBeGreaterThanOrEqual(PINBALL_BOUNDS.top + PINBALL_BALL_R - 1e-6);
      expect(state.ball.y).toBeLessThanOrEqual(PINBALL_BOUNDS.bottom - PINBALL_BALL_R + 1e-6);
    }
    expect(state.status).toBe('over');
    expect(drains).toBe(startBalls);
    expect(state.ballsTotal).toBe(startBalls);
    expect(state.ballIndex).toBe(startBalls);
  });
});