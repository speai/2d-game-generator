import { describe, expect, it } from 'vitest';
import {
  SOCCER_GOAL_X1,
  SOCCER_GOAL_X2,
  SOCCER_GOAL_Y,
  SOCCER_KEEPER_MAX,
  SOCCER_KEEPER_MIN,
  SOCCER_SHOTS,
  SOCCER_SPOT_X,
  SOCCER_SPOT_Y,
  SOCCER_TIME_MS,
  createStateSoccer,
  dispatchSoccer,
  normalizeConfigSoccer,
  soccerGoalPoints,
  soccerShotsLeft,
  type StateSoccer,
} from '../src/index';

function finishResult(state: StateSoccer): { state: StateSoccer; types: string[] } {
  let s = state;
  const types: string[] = [];
  for (let i = 0; i < 100 && s.phase === 'result'; i++) {
    const res = dispatchSoccer(s, { type: 'tick', ms: 16.67 });
    s = res.state;
    for (const e of res.events) types.push(e.type);
  }
  return { state: s, types };
}

describe('kernel-soccer', () => {
  it('normalizes config and builds series/timed state', () => {
    expect(normalizeConfigSoccer()).toEqual({ difficulty: 'normal', mode: 'series' });
    expect(normalizeConfigSoccer({ difficulty: 'hard', mode: 'timed' })).toEqual({ difficulty: 'hard', mode: 'timed' });
    const series = createStateSoccer(1, { difficulty: 'normal', mode: 'series' });
    expect(series.timeLeftMs).toBe(0);
    expect(soccerShotsLeft(series)).toBe(SOCCER_SHOTS);
    expect(series.phase).toBe('aiming');
    expect(series.keeper.x).toBe(SOCCER_SPOT_X);
    const timed = createStateSoccer(2, { difficulty: 'easy', mode: 'timed' });
    expect(timed.timeLeftMs).toBe(SOCCER_TIME_MS);
    expect(soccerShotsLeft(timed)).toBe(0);
  });

  it('scores 100 base, a 25 corner bonus and a capped streak bonus', () => {
    expect(soccerGoalPoints(180, 1)).toBe(100);
    expect(soccerGoalPoints(110, 1)).toBe(125);
    expect(soccerGoalPoints(180, 2)).toBe(120);
    expect(soccerGoalPoints(180, 3)).toBe(140);
    expect(soccerGoalPoints(180, 9)).toBe(140);
    expect(soccerGoalPoints(260, 2)).toBe(145);
    expect(soccerGoalPoints(SOCCER_GOAL_X1 - 1, 1)).toBe(0);
  });

  it('shoots only while aiming, clamps aim and power, and increments attempts', () => {
    const s = createStateSoccer(3, { difficulty: 'normal', mode: 'series' });
    const res = dispatchSoccer(s, { type: 'shoot', aimX: 999, power: 5 });
    expect(res.events[0]?.type).toBe('shoot');
    expect(res.state.phase).toBe('flying');
    expect(res.state.shotsTaken).toBe(1);
    expect(res.state.aimX).toBe(SOCCER_GOAL_X2 + 36);
    expect(res.state.power).toBe(1);
    const again = dispatchSoccer(res.state, { type: 'shoot', aimX: 180, power: 0.5 });
    expect(again.events).toHaveLength(0);
    expect(again.state.shotsTaken).toBe(1);
    const weak = dispatchSoccer(s, { type: 'shoot', aimX: 180, power: 0 });
    expect(weak.state.power).toBe(0.15);
    expect(weak.state.keeper.targetX).toBeGreaterThanOrEqual(SOCCER_KEEPER_MIN);
    expect(weak.state.keeper.targetX).toBeLessThanOrEqual(SOCCER_KEEPER_MAX);
  });

  it('curves the ball path and lands exactly on the aim point at the goal line', () => {
    const s = createStateSoccer(4, { difficulty: 'easy', mode: 'series' });
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: 250, power: 0.5 }).state;
    const mid = dispatchSoccer(shot, { type: 'tick', ms: 200 }).state;
    expect(mid.phase).toBe('flying');
    expect(mid.ball.y).toBeLessThan(SOCCER_SPOT_Y);
    expect(mid.ball.y).toBeGreaterThan(SOCCER_GOAL_Y);
    // lateral bend makes the mid-flight x differ from the straight interpolation
    // finish flight
    let end = mid;
    for (let i = 0; i < 40 && end.phase === 'flying'; i++) end = dispatchSoccer(end, { type: 'tick', ms: 16.67 }).state;
    expect(end.ball.x).toBeCloseTo(250, 5);
    expect(end.ball.y).toBeCloseTo(SOCCER_GOAL_Y, 5);
    expect(end.phase).toBe('result');
  });

  it('a goal is awarded when the keeper cannot reach, with corner bonus and streak', () => {
    const s = createStateSoccer(5, { difficulty: 'normal', mode: 'series' });
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: 252, power: 0.7 }).state;
    shot.keeper.targetX = SOCCER_KEEPER_MIN; // force keeper to the far left
    let r = { state: shot, events: [] as ReturnType<typeof dispatchSoccer>['events'] };
    for (let i = 0; i < 60 && r.state.phase === 'flying'; i++) r = dispatchSoccer(r.state, { type: 'tick', ms: 16.67 });
    const goal = r.events.find((e) => e.type === 'goal');
    expect(goal).toBeTruthy();
    if (goal && goal.type === 'goal') {
      expect(goal.points).toBe(125);
      expect(goal.corner).toBe(true);
      expect(goal.streak).toBe(1);
    }
    expect(r.state.goals).toBe(1);
    expect(r.state.score).toBe(125);
    expect(r.state.bestStreak).toBe(1);
    expect(r.state.lastResult).toBe('goal');
    expect(r.state.phase).toBe('result');

    const next = finishResult(r.state);
    expect(next.types).toContain('reset');
    expect(next.state.phase).toBe('aiming');
    expect(next.state.ball.x).toBe(SOCCER_SPOT_X);
    expect(next.state.ball.y).toBe(SOCCER_SPOT_Y);
    expect(next.state.keeper.x).toBe(SOCCER_SPOT_X);
  });

  it('the keeper saves when diving within reach and resets the streak', () => {
    const s = createStateSoccer(6, { difficulty: 'hard', mode: 'series' });
    s.streak = 2;
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: 200, power: 0.7 }).state;
    shot.keeper.targetX = 205;
    let st = shot;
    const types: string[] = [];
    for (let i = 0; i < 60 && st.phase === 'flying'; i++) {
      const res = dispatchSoccer(st, { type: 'tick', ms: 16.67 });
      st = res.state;
      for (const e of res.events) types.push(e.type);
    }
    expect(types).toContain('saved');
    expect(st.saved).toBe(1);
    expect(st.goals).toBe(0);
    expect(st.streak).toBe(0);
    expect(st.lastResult).toBe('saved');
  });

  it('an aim outside the posts counts as wide and clears the streak', () => {
    const s = createStateSoccer(7, { difficulty: 'easy', mode: 'series' });
    s.streak = 1;
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: SOCCER_GOAL_X2 + 30, power: 0.6 }).state;
    shot.keeper.targetX = SOCCER_GOAL_X2 + 30;
    let st = shot;
    const types: string[] = [];
    for (let i = 0; i < 60 && st.phase === 'flying'; i++) {
      const res = dispatchSoccer(st, { type: 'tick', ms: 16.67 });
      st = res.state;
      for (const e of res.events) types.push(e.type);
    }
    expect(types).toContain('wide');
    expect(st.missed).toBe(1);
    expect(st.streak).toBe(0);
    expect(st.lastResult).toBe('wide');
  });

  it('ends a five-kick series after the last result with an over event', () => {
    let s = createStateSoccer(8, { difficulty: 'easy', mode: 'series' });
    s.shotsTaken = SOCCER_SHOTS - 1;
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: 180, power: 0.5 }).state;
    shot.keeper.targetX = SOCCER_KEEPER_MIN;
    let st = shot;
    for (let i = 0; i < 60 && st.phase === 'flying'; i++) st = dispatchSoccer(st, { type: 'tick', ms: 16.67 }).state;
    expect(st.phase).toBe('result');
    const end = finishResult(st);
    expect(end.state.phase).toBe('over');
    const over = end.types.includes('over');
    expect(over).toBe(true);
    expect(st.shotsTaken).toBe(SOCCER_SHOTS);
    expect(soccerShotsLeft(end.state)).toBe(0);
  });

  it('ends timed mode when the clock runs out during aiming', () => {
    const s = createStateSoccer(9, { difficulty: 'normal', mode: 'timed' });
    s.timeLeftMs = 80;
    const res = dispatchSoccer(s, { type: 'tick', ms: 120 });
    expect(res.state.phase).toBe('over');
    expect(res.state.timeLeftMs).toBe(0);
    const over = res.events.find((e) => e.type === 'over');
    expect(over && over.type === 'over' ? over.reason : '').toBe('time');
    expect(res.state.ball.x).toBe(SOCCER_SPOT_X);
  });

  it('keeps the clock ticking during flight and ends timed mode after the result pause', () => {
    const s = createStateSoccer(10, { difficulty: 'normal', mode: 'timed' });
    s.timeLeftMs = 300;
    const shot = dispatchSoccer(s, { type: 'shoot', aimX: 180, power: 0.5 }).state;
    shot.keeper.targetX = SOCCER_KEEPER_MIN;
    let st = shot;
    for (let i = 0; i < 60 && st.phase === 'flying'; i++) st = dispatchSoccer(st, { type: 'tick', ms: 16.67 }).state;
    expect(st.phase).toBe('result');
    expect(st.timeLeftMs).toBeLessThan(150);
    expect(st.timeLeftMs).toBeGreaterThanOrEqual(0);
    const end = finishResult(st);
    expect(end.state.phase).toBe('over');
    expect(end.types).toContain('over');
  });
});