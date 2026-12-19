import { describe, expect, it } from 'vitest';
import {
  aimFromDir,
  chargePower,
  clamp,
  createAimStepper,
  dragToAim,
  normalize,
  rayCircle,
  rayRect,
  raySegment,
  reflect,
  steerAim,
  trajectoryPoints,
  wrapAngle,
} from '../src/index';

describe('@games/aim math', () => {
  it('normalizes vectors and clamps ranges safely', () => {
    expect(normalize(3, 4)).toEqual({ x: 0.6, y: 0.8 });
    expect(normalize(0, 0)).toEqual({ x: 0, y: 0 });
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(-Math.PI, 6);
  });

  it('maps pull and toward drags into direction and clamped power', () => {
    const pull = dragToAim(30, 40, 100, 'pull');
    expect(pull.dirX).toBeCloseTo(-0.6, 6);
    expect(pull.dirY).toBeCloseTo(-0.8, 6);
    expect(pull.power).toBeCloseTo(0.5, 6);
    expect(pull.distance).toBeCloseTo(50, 6);
    const toward = dragToAim(0, -200, 100, 'toward');
    expect(toward.dirX).toBeCloseTo(0, 6);
    expect(toward.dirY).toBeCloseTo(-1, 6);
    expect(toward.power).toBe(1);
    const zero = dragToAim(0, 0, 100, 'pull');
    expect(zero).toEqual({ dirX: 0, dirY: 0, power: 0, distance: 0, angle: 0 });
  });

  it('builds aims from directions and steers angles while wrapping', () => {
    const a = aimFromDir(3, 4, 2);
    expect(a.dirX).toBeCloseTo(0.6, 6);
    expect(a.dirY).toBeCloseTo(0.8, 6);
    expect(a.power).toBe(1);
    const up = aimFromDir(0, -1, 0.5);
    const left = steerAim(up, -Math.PI / 2, 0.1);
    expect(left.dirX).toBeCloseTo(-1, 6);
    expect(left.dirY).toBeCloseTo(0, 5);
    expect(left.power).toBeCloseTo(0.6, 6);
    const under = steerAim(up, 0.2, -2);
    expect(under.power).toBe(0);
  });

  it('keyboard stepper nudges angle + power and ignores unrelated keys', () => {
    const st = createAimStepper({ dirX: 0, dirY: -1, power: 0.4 });
    expect(st.nudge('x')).toBe(false);
    expect(st.nudge('ArrowRight')).toBe(true);
    expect(st.aim.dirX).toBeGreaterThan(0);
    expect(st.aim.power).toBeCloseTo(0.4, 6);
    expect(st.nudge('w')).toBe(true);
    expect(st.aim.power).toBeCloseTo(0.46, 6);
    expect(st.nudge('ArrowDown')).toBe(true);
    expect(st.aim.power).toBeCloseTo(0.4, 6);
    expect(st.nudge('a')).toBe(true);
  });

  it('chargePower oscillates 0 to 1 and back as a triangle wave', () => {
    expect(chargePower(0, 1000)).toBe(0);
    expect(chargePower(250, 1000)).toBeCloseTo(0.5, 6);
    expect(chargePower(500, 1000)).toBe(1);
    expect(chargePower(750, 1000)).toBeCloseTo(0.5, 6);
    expect(chargePower(1000, 1000)).toBe(0);
    expect(chargePower(123, 0)).toBe(0);
  });

  it('samples projectile trajectories with gravity/curve and stops at bounds or stopAt', () => {
    const flat = trajectoryPoints(0, 0, { vx: 10, vy: 0, steps: 4, dt: 0.1 });
    expect(flat).toHaveLength(5);
    expect(flat[4]?.x).toBeCloseTo(4, 6);
    const arc = trajectoryPoints(0, 100, { vx: 10, vy: -20, gravity: 200, steps: 3, dt: 0.1 });
    expect(arc[1]?.y).toBeCloseTo(99, 5);
    expect(arc[3]?.y).toBeGreaterThan(arc[1]?.y ?? 0);
    const curved = trajectoryPoints(0, 0, { vx: 10, vy: 0, ax: 5, steps: 10, dt: 0.1 });
    expect(curved[curved.length - 1]?.x).toBeGreaterThan(10);
    const clipped = trajectoryPoints(0, 0, {
      vx: 10,
      vy: 0,
      steps: 20,
      dt: 0.1,
      bounds: { left: -1, top: -1, right: 2.5, bottom: 1 },
    });
    expect(clipped[clipped.length - 1]?.x).toBeGreaterThan(2.5);
    expect(clipped.length).toBeLessThan(5);
    const hit = trajectoryPoints(0, 0, { vx: 10, vy: 0, steps: 20, dt: 0.1, stopAt: (p) => p.x >= 1.5 });
    expect(hit[hit.length - 1]?.x).toBeGreaterThanOrEqual(1.5);
    expect(hit.length).toBeLessThan(5);
  });

  it('rayCircle returns nearest forward hit and handles inside origins', () => {
    const hit = rayCircle(0, 0, 1, 0, 10, 0, 3);
    expect(hit).not.toBeNull();
    expect(hit?.t).toBeCloseTo(7, 6);
    expect(hit?.x).toBeCloseTo(7, 6);
    expect(hit?.nx).toBeCloseTo(-1, 6);
    expect(hit?.ny).toBeCloseTo(0, 6);
    expect(rayCircle(0, 0, 1, 0, 10, 6, 3)).toBeNull();
    expect(rayCircle(0, 0, -1, 0, 10, 0, 3)).toBeNull();
    const inside = rayCircle(10, 0, 1, 0, 10, 0, 3);
    expect(inside?.t).toBe(0);
  });

  it('rayRect returns entry point and face normal for slabs', () => {
    const rect = { x: 10, y: -5, w: 10, h: 10 };
    const hit = rayRect(0, 0, 1, 0, rect);
    expect(hit?.t).toBeCloseTo(10, 6);
    expect(hit?.x).toBeCloseTo(10, 6);
    expect(hit?.nx).toBe(-1);
    expect(hit?.ny).toBe(0);
    const side = rayRect(15, -20, 0, 1, rect);
    expect(side?.t).toBeCloseTo(15, 6);
    expect(side?.ny).toBe(-1);
    expect(rayRect(0, 0, 1, 0.5, { x: 10, y: 12, w: 10, h: 4 })).toBeNull();
    expect(rayRect(15, 0, 1, 0, rect)?.t).toBe(0);
  });

  it('raySegment intersects finite segments with outward normals', () => {
    const hit = raySegment(0, 0, 1, 0, 10, -5, 10, 5);
    expect(hit?.t).toBeCloseTo(10, 6);
    expect(hit?.x).toBeCloseTo(10, 6);
    expect(hit?.y).toBeCloseTo(0, 6);
    expect(hit?.nx).toBe(-1);
    expect(Math.abs(hit?.ny ?? 1)).toBeLessThan(1e-6);
    expect(raySegment(0, 0, 1, 0, 10, 6, 10, 9)).toBeNull();
    expect(raySegment(0, 0, 1, 0, -10, -5, -10, 5)).toBeNull();
    expect(raySegment(0, 0, 1, 0, 10, 0, 10, 5)).toBeTruthy();
  });

  it('reflect mirrors a vector around a normal', () => {
    const r = reflect(1, -0.5, 0, 1);
    expect(r.x).toBeCloseTo(1, 6);
    expect(r.y).toBeCloseTo(0.5, 6);
    const wall = reflect(0.6, 0.8, -1, 0);
    expect(wall.x).toBeCloseTo(-0.6, 6);
    expect(wall.y).toBeCloseTo(0.8, 6);
    expect(reflect(1, 2, 0, 0)).toEqual({ x: 1, y: 2 });
  });
});