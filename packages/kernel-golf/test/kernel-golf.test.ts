import { describe, expect, it } from 'vitest';
import {
  GOLF_BALL_R,
  GOLF_H,
  GOLF_HOLES,
  GOLF_MAX_SPEED,
  GOLF_MAX_STROKES,
  GOLF_MIN_SPEED,
  GOLF_W,
  createStateGolf,
  currentGolfHole,
  dispatchGolf,
  golfTotalPar,
  normalizeConfigGolf,
  type StateGolf,
} from '../src/index';

function runTicks(state: StateGolf, ms = 16.67, max = 800): { state: StateGolf; types: string[] } {
  let s = state;
  const types: string[] = [];
  for (let i = 0; i < max; i++) {
    const res = dispatchGolf(s, { type: 'tick', ms });
    s = res.state;
    for (const e of res.events) types.push(e.type);
    if (s.status !== 'moving') break;
  }
  return { state: s, types };
}

describe('kernel-golf', () => {
  it('normalizes config, exposes 7 holes and totals par for 3/5/7', () => {
    expect(normalizeConfigGolf()).toEqual({ holes: 3, guide: 'on' });
    expect(normalizeConfigGolf({ holes: '7', guide: 'off' })).toEqual({ holes: 7, guide: 'off' });
    expect(GOLF_HOLES).toHaveLength(7);
    expect(golfTotalPar({ holes: 3, guide: 'on' })).toBe(2 + 3 + 3);
    expect(golfTotalPar({ holes: 5, guide: 'on' })).toBe(14);
    expect(golfTotalPar({ holes: 7, guide: 'on' })).toBe(22);
    const s = createStateGolf(1, { holes: 5, guide: 'off' });
    const hole = currentGolfHole(s);
    expect(s.ball.x).toBe(hole.tee.x);
    expect(s.ball.y).toBe(hole.tee.y);
    expect(s.status).toBe('aiming');
  });

  it('all hole tees and cups sit inside bounds and outside walls and hazards', () => {
    for (const hole of GOLF_HOLES) {
      for (const pt of [hole.tee, hole.cup]) {
        expect(pt.x).toBeGreaterThan(GOLF_BALL_R);
        expect(pt.x).toBeLessThan(GOLF_W - GOLF_BALL_R);
        expect(pt.y).toBeGreaterThan(GOLF_BALL_R);
        expect(pt.y).toBeLessThan(GOLF_H - GOLF_BALL_R);
        for (const w of hole.walls) {
          const inside = pt.x > w.x - 4 && pt.x < w.x + w.w + 4 && pt.y > w.y - 4 && pt.y < w.y + w.h + 4;
          expect(inside).toBe(false);
        }
        for (const w of hole.water) {
          expect(Math.hypot(pt.x - w.x, pt.y - w.y)).toBeGreaterThan(w.r + 4);
        }
      }
    }
  });

  it('shoots only while aiming, counts strokes and clamps launch speed', () => {
    const s = createStateGolf(2, { holes: 3, guide: 'on' });
    const none = dispatchGolf(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0 });
    expect(none.events).toHaveLength(0);
    expect(none.state.totalStrokes).toBe(0);
    const res = dispatchGolf(s, { type: 'shoot', dirX: 0, dirY: -500, power: 9 });
    expect(res.events[0]).toEqual({ type: 'shoot', power: 1, strokes: 1 });
    expect(res.state.status).toBe('moving');
    expect(res.state.strokesThisHole).toBe(1);
    expect(res.state.totalStrokes).toBe(1);
    expect(Math.hypot(res.state.ball.vx, res.state.ball.vy)).toBeCloseTo(GOLF_MAX_SPEED, 5);
    const again = dispatchGolf(res.state, { type: 'shoot', dirX: 0, dirY: -1, power: 0.5 });
    expect(again.events).toHaveLength(0);
    const weak = dispatchGolf(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0.5 });
    expect(Math.hypot(weak.state.ball.vx, weak.state.ball.vy)).toBeCloseTo(
      GOLF_MIN_SPEED + 0.5 * (GOLF_MAX_SPEED - GOLF_MIN_SPEED),
      5,
    );
  });

  it('rolls to rest and returns to aiming without extra strokes', () => {
    const s = createStateGolf(3, { holes: 3, guide: 'on' });
    let res = dispatchGolf(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0.25 });
    const done = runTicks(res.state);
    expect(done.state.status).toBe('aiming');
    expect(done.state.totalStrokes).toBe(1);
    expect(done.state.ball.vx).toBe(0);
    expect(done.state.ball.vy).toBe(0);
  });

  it('bounces off a wall and reverses velocity', () => {
    const s = createStateGolf(4, { holes: 3, guide: 'on' });
    s.holeIndex = 0;
    s.ball = { x: 180, y: 420, vx: 0, vy: -480 };
    s.status = 'moving';
    s.strokesThisHole = 1;
    s.totalStrokes = 1;
    const done = runTicks(s, 16.67, 40);
    expect(done.types).toContain('bounce');
    // After hitting the wall at y=305, the ball should roll back down.
    expect(done.state.ball.y).toBeGreaterThan(305);
    expect(done.state.ball.vy).toBeGreaterThan(0);
  });

  it('water hazards reset the ball to the tee and add a penalty stroke', () => {
    const s = createStateGolf(5, { holes: 3, guide: 'on' });
    // Hole 4 has water at (180, 265) between two walls; load it directly.
    s.holeIndex = 3;
    const hole = currentGolfHole(s);
    s.ball = { x: 180, y: 300, vx: 0, vy: -260 };
    s.status = 'moving';
    s.strokesThisHole = 1;
    s.totalStrokes = 1;
    const res = dispatchGolf(s, { type: 'tick', ms: 100 });
    expect(res.events.some((e) => e.type === 'water')).toBe(true);
    const water = res.events.find((e) => e.type === 'water');
    expect(water && water.type === 'water' ? water.penalty : 0).toBe(1);
    expect(res.state.status).toBe('aiming');
    expect(res.state.ball.x).toBe(hole.tee.x);
    expect(res.state.ball.y).toBe(hole.tee.y);
    expect(res.state.strokesThisHole).toBe(2);
    expect(res.state.totalStrokes).toBe(2);
  });

  it('sinks the ball to finish a hole, advances with next and ends after the last hole', () => {
    const s = createStateGolf(6, { holes: 3, guide: 'on' });
    s.ball = { x: 180, y: 72 + 14, vx: 0, vy: -180 };
    s.status = 'moving';
    s.strokesThisHole = 2;
    s.totalStrokes = 2;
    const res = dispatchGolf(s, { type: 'tick', ms: 100 });
    const holed = res.events.find((e) => e.type === 'holed');
    expect(holed).toBeTruthy();
    if (holed && holed.type === 'holed') {
      expect(holed.hole).toBe(1);
      expect(holed.strokes).toBe(2);
      expect(holed.par).toBe(2);
      expect(holed.pickedUp).toBe(false);
    }
    expect(res.state.status).toBe('holed');
    expect(res.state.results).toEqual([{ strokes: 2, par: 2 }]);
    const toNext = dispatchGolf(res.state, { type: 'next' });
    expect(toNext.state.status).toBe('aiming');
    expect(toNext.state.holeIndex).toBe(1);
    const hole2 = currentGolfHole(toNext.state);
    expect(toNext.state.ball.x).toBe(hole2.tee.x);
    expect(toNext.state.strokesThisHole).toBe(0);
    expect(toNext.events[0]).toEqual({ type: 'hole', hole: 2 });

    // Finish the last of 3 holes.
    let st = toNext.state;
    st.results.push({ strokes: 3, par: 3 }, { strokes: 4, par: 3 });
    st.totalStrokes = 9;
    st.holeIndex = 2;
    st.ball = { x: 270, y: 85, vx: -30, vy: 0 };
    st.status = 'moving';
    st.strokesThisHole = 4;
    let doneState = st;
    let doneEvents: string[] = [];
    for (let i = 0; i < 40 && doneState.status === 'moving'; i++) {
      const r = dispatchGolf(doneState, { type: 'tick', ms: 16.67 });
      doneState = r.state;
      doneEvents = doneEvents.concat(r.events.map((e) => e.type));
    }
    expect(doneEvents).toContain('holed');
    expect(doneState.status).toBe('holed');
    const end = dispatchGolf(doneState, { type: 'next' });
    expect(end.state.status).toBe('done');
    const done = end.events.find((e) => e.type === 'done');
    expect(done && done.type === 'done' ? { strokes: done.strokes, par: done.par, relative: done.relative, holes: done.holes } : null).toEqual({
      strokes: 9,
      par: 8,
      relative: 1,
      holes: 3,
    });
  });

  it('auto-picks up the ball at the stroke cap', () => {
    const s = createStateGolf(7, { holes: 3, guide: 'on' });
    s.strokesThisHole = GOLF_MAX_STROKES - 1;
    s.totalStrokes = GOLF_MAX_STROKES - 1;
    let res = dispatchGolf(s, { type: 'shoot', dirX: 1, dirY: 0.2, power: 0.3 });
    expect(res.state.strokesThisHole).toBe(GOLF_MAX_STROKES);
    const done = runTicks(res.state);
    const holed = done.state.status === 'holed';
    expect(holed).toBe(true);
    expect(done.state.pickedUp).toBe(true);
    expect(done.state.results[0]?.strokes).toBe(GOLF_MAX_STROKES);
  });
});