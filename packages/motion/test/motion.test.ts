import { describe, expect, it } from 'vitest';
import {
  approach,
  clamp,
  clamp01,
  gapWindow,
  integrateSpeed,
  overlap1D,
  stepBodyY,
  stepPingPong,
  stepRun,
  stepTilt,
  weightedCenter,
  windAt,
} from '../src/index';

describe('@games/motion', () => {
  it('clamps numbers and normalizes non-finite input', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
    expect(clamp(Number.NaN, 2, 8)).toBe(2);
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.4)).toBe(0.4);
    expect(clamp01(3)).toBe(1);
  });

  it('approaches a target without overshooting', () => {
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(10, 0, 4)).toBe(6);
    expect(approach(5, 5, 2)).toBe(5);
    expect(approach(5, 9, 0)).toBe(5);
  });

  it('integrates vertical motion deterministically and is frame-rate independent', () => {
    const a = stepBodyY(100, 0, 600, 1000);
    expect(a.y).toBeCloseTo(400, 6);
    expect(a.vy).toBeCloseTo(600, 6);
    // Same total time in 60 fixed steps lands on the same y and vy.
    let y = 100;
    let vy = 0;
    for (let i = 0; i < 60; i++) {
      const s = stepBodyY(y, vy, 600, 1000 / 60);
      y = s.y;
      vy = s.vy;
    }
    expect(y).toBeCloseTo(a.y, 6);
    expect(vy).toBeCloseTo(a.vy, 6);
    // With drag the closed-form solution is also frame-rate independent.
    let dy = 300;
    let dvy = 0;
    for (let i = 0; i < 60; i++) {
      const s = stepBodyY(dy, dvy, -500, 1000 / 60, { drag: 0.3 });
      dy = s.y;
      dvy = s.vy;
    }
    const one = stepBodyY(300, 0, -500, 1000, { drag: 0.3 });
    expect(dy).toBeCloseTo(one.y, 6);
    expect(dvy).toBeCloseTo(one.vy, 6);
  });

  it('applies drag and velocity caps in stepBodyY', () => {
    const capped = stepBodyY(0, 1000, 500, 100, { maxAbsVy: 300 });
    expect(capped.vy).toBe(300);
    expect(capped.y).toBeCloseTo(102.5, 6);
    const dragged = stepBodyY(0, 100, 0, 1000, { drag: Math.log(2) });
    expect(dragged.vy).toBeCloseTo(50, 6);
    expect(dragged.y).toBeCloseTo((100 * (1 - 0.5)) / Math.log(2), 6);
    // Terminal velocity under drag + gravity.
    const terminal = stepBodyY(0, 0, 1000, 20000, { drag: 2 });
    expect(terminal.vy).toBeCloseTo(500, 3);
    expect(stepBodyY(7, 3, 100, 0)).toEqual({ y: 7, vy: 3 });
  });

  it('keeps stepBodyY monotonic for opposing thrust', () => {
    let y = 300;
    let vy = 0;
    for (let i = 0; i < 30; i++) {
      const s = stepBodyY(y, vy, -900, 1000 / 60);
      y = s.y;
      vy = s.vy;
    }
    expect(y).toBeLessThan(300);
    expect(vy).toBeLessThan(0);
  });

  it('bounces back and forth with stepPingPong and preserves overshoot', () => {
    // 500 ms reaches the right endpoint exactly; 600 ms reflects with 10 px overshoot.
    expect(stepPingPong(50, 1, 100, 500, 0, 100)).toEqual({ pos: 100, dir: 1 });
    let s = stepPingPong(50, 1, 100, 600, 0, 100);
    expect(s.pos).toBeCloseTo(90, 6);
    expect(s.dir).toBe(-1);
    s = stepPingPong(90, 1, 100, 200, 0, 100);
    expect(s.pos).toBeCloseTo(90, 6);
    expect(s.dir).toBe(-1);
    s = stepPingPong(10, -1, 50, 400, 0, 100);
    expect(s.pos).toBeCloseTo(10, 6);
    expect(s.dir).toBe(1);
    // Huge dt folds cleanly inside bounds.
    const big = stepPingPong(40, 1, 1000, 10000, 0, 100);
    expect(big.pos).toBeGreaterThanOrEqual(0);
    expect(big.pos).toBeLessThanOrEqual(100);
    expect([1, -1]).toContain(big.dir);
    // Zero span collapses to min.
    expect(stepPingPong(12, 1, 50, 100, 5, 5)).toEqual({ pos: 5, dir: 1 });
  });

  it('measures 1D interval overlap', () => {
    expect(overlap1D(0, 10, 5, 15)).toBe(5);
    expect(overlap1D(0, 10, 10, 20)).toBe(0);
    expect(overlap1D(0, 10, 12, 20)).toBe(0);
    expect(overlap1D(-6, 6, -2, 9)).toBe(8);
  });

  it('computes a weighted center of mass', () => {
    expect(weightedCenter([{ x: 0, weight: 1 }, { x: 10, weight: 3 }])).toBeCloseTo(7.5, 6);
    expect(weightedCenter([{ x: 180, weight: 176 }, { x: 260, weight: 72 }, { x: 0, weight: 0 }])).toBeCloseTo(
      (180 * 176 + 260 * 72) / 248,
      6,
    );
    expect(weightedCenter([], 42)).toBe(42);
    expect(weightedCenter([{ x: Number.NaN, weight: 1 }], 5)).toBe(5);
  });

  it('produces deterministic bounded wind from distance and phase', () => {
    expect(windAt(500, 1.2, 0)).toBe(0);
    for (let d = 0; d < 4000; d += 173) {
      const w = windAt(d, 0.7, 120);
      expect(Math.abs(w)).toBeLessThanOrEqual(120);
      expect(windAt(d, 0.7, 120)).toBe(w);
    }
    const values = new Set<number>();
    for (let d = 0; d < 1200; d += 50) values.add(Math.round(windAt(d, 0.4, 100)));
    expect(values.size).toBeGreaterThan(4);
    // Sign flips exist over a long glide.
    let pos = false;
    let neg = false;
    for (let d = 0; d < 3000; d += 20) {
      const w = windAt(d, 0.2, 100);
      if (w > 5) pos = true;
      if (w < -5) neg = true;
    }
    expect(pos && neg).toBe(true);
  });

  it('builds gap windows inside bounds', () => {
    const g = gapWindow(0, 500, 150, 40);
    expect(g.center).toBeCloseTo(115, 6);
    expect(g.min).toBeCloseTo(40, 6);
    expect(g.max).toBeCloseTo(190, 6);
    const hi = gapWindow(1, 500, 150, 40);
    expect(hi.center).toBeCloseTo(385, 6);
    expect(hi.max).toBeCloseTo(460, 6);
    const mid = gapWindow(0.5, 500, 150, 40);
    expect(mid.center).toBeCloseTo(250, 6);
    expect(mid.max - mid.min).toBeCloseTo(150, 6);
  });

  it('limits gap jumps relative to the previous center', () => {
    const g = gapWindow(1, 500, 120, 50, 250, 80);
    expect(g.center).toBeLessThanOrEqual(330);
    expect(g.center).toBeGreaterThanOrEqual(170);
    expect(g.center).toBeCloseTo(330, 6);
    const low = gapWindow(0, 500, 120, 50, 250, 80);
    expect(low.center).toBeCloseTo(170, 6);
    // Previous center outside feasible range is clamped back into bounds.
    const far = gapWindow(0.5, 500, 120, 50, 20, 10);
    expect(far.center).toBeCloseTo(110, 6);
  });

  it('never produces an oversized gap', () => {
    const g = gapWindow(0.5, 100, 500, 20);
    expect(g.min).toBeGreaterThanOrEqual(20);
    expect(g.max).toBeLessThanOrEqual(80);
    expect(g.max - g.min).toBeCloseTo(60, 6);
  });

  it('integrates speed with acceleration and clamps to bounds', () => {
    expect(integrateSpeed(0, 300, 1000, 0, 500)).toBe(300);
    expect(integrateSpeed(450, 300, 1000, 0, 500)).toBe(500);
    expect(integrateSpeed(200, -300, 1000, 50, 500)).toBe(50);
    expect(integrateSpeed(100, -50, 500, 0, 400)).toBe(75);
    expect(integrateSpeed(Number.NaN, 100, 100, 0, 100)).toBe(10);
  });

  it('steps horizontal run speed with acceleration, friction and frame-rate independence', () => {
    let vx = 0;
    for (let i = 0; i < 30; i++) vx = stepRun(vx, 1, 1200, 900, 1000 / 60, 180);
    expect(vx).toBeCloseTo(180, 5);
    expect(stepRun(0, -1, 1200, 900, 1000 / 60, 180)).toBeCloseTo(-20, 5);
    expect(stepRun(150, 0, 1200, 900, 1000 / 60, 180)).toBeCloseTo(135, 5);
    expect(stepRun(-30, 0, 1200, 900, 1000 / 60, 180)).toBeCloseTo(-15, 5);
    expect(stepRun(50, 0, 1200, 900, 0, 180)).toBe(50);
  });

  it('steps tilt with damping, torque, speed/angle clamps and safe zero-dt handling', () => {
    expect(stepTilt(1, 2, 10, 0)).toEqual({ angle: 1, angularVelocity: 2 });
    const powered = stepTilt(0, 0, 30, 100, { damping: 1, maxAbsSpeed: 2 });
    expect(powered.angularVelocity).toBe(2);
    expect(powered.angularVelocity).toBeLessThanOrEqual(2);
    expect(powered.angle).toBeGreaterThan(0);
    const free = stepTilt(0, 4, 0, 100, { damping: 2 });
    expect(free.angularVelocity).toBeCloseTo(4 * Math.exp(-0.2), 6);
    expect(free.angle).toBeCloseTo(free.angularVelocity * 0.1, 3);
    const clamped = stepTilt(0.95, 10, 40, 100, { damping: 0, maxAbsSpeed: 6, maxAbsAngle: 1 });
    expect(clamped.angle).toBe(1);
    expect(clamped.angularVelocity).toBe(0);
    // Frame-rate independence: 100 x 10ms steps agree closely with 200 x 5ms steps.
    let angleA = 0.4;
    let avA = -3;
    for (let i = 0; i < 100; i++) {
      const r = stepTilt(angleA, avA, 12, 10, { damping: 0.8, maxAbsSpeed: 40 });
      angleA = r.angle;
      avA = r.angularVelocity;
    }
    let angleB = 0.4;
    let avB = -3;
    for (let i = 0; i < 200; i++) {
      const r = stepTilt(angleB, avB, 12, 5, { damping: 0.8, maxAbsSpeed: 40 });
      angleB = r.angle;
      avB = r.angularVelocity;
    }
    expect(Math.abs(avA - avB)).toBeLessThan(0.03);
    expect(Math.abs(angleA - angleB)).toBeLessThan(0.06);
    expect(avA).toBeGreaterThan(-3);
    expect(angleA).toBeGreaterThan(0.4);
    expect(stepTilt(Number.NaN, Number.NaN, Number.NaN, Number.NaN)).toEqual({ angle: 0, angularVelocity: 0 });
  });
});