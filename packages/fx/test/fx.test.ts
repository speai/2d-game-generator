import { describe, expect, it } from 'vitest';
import {
  FX_MAX_PARTICLES,
  FX_MAX_POPS,
  burstFx,
  createFxState,
  flashAlpha,
  flashFx,
  isFxIdle,
  particleOpacity,
  particleScale,
  popFx,
  popProgress,
  shakeFx,
  shakeOffset,
  stepFx,
} from '../src/index';

describe('@games/fx', () => {
  it('creates an idle deterministic state with a clamped motion factor', () => {
    const s = createFxState(42);
    expect(s.seed).toBe(42);
    expect(s.rngState).toBe(42);
    expect(s.motion).toBe(1);
    expect(s.particles).toEqual([]);
    expect(s.pops).toEqual([]);
    expect(s.shake).toEqual({ amplitude: 0, remainingMs: 0, durationMs: 0 });
    expect(s.flash.remainingMs).toBe(0);
    expect(isFxIdle(s)).toBe(true);
    expect(createFxState(1, -3).motion).toBe(0);
    expect(createFxState(1, 9).motion).toBe(1);
  });

  it('same seed and same burst options produce identical particles', () => {
    const opts = { x: 50, y: 50, preset: 'confetti' as const };
    const a = burstFx(createFxState(7), opts);
    const b = burstFx(createFxState(7), opts);
    expect(a.particles).toEqual(b.particles);
    expect(a.rngState).toBe(b.rngState);
    expect(a.nextId).toBe(b.nextId);
    expect(a.particles).toHaveLength(26);
    expect(a.particles.every((p) => p.tag === 'confetti' && p.shape === 'confetti')).toBe(true);
  });

  it('different seeds produce different bursts but stay within the coordinate canvas', () => {
    const a = burstFx(createFxState(1), { x: 50, y: 50, preset: 'spark' });
    const b = burstFx(createFxState(2), { x: 50, y: 50, preset: 'spark' });
    expect(a.particles.map((p) => p.vx)).not.toEqual(b.particles.map((p) => p.vx));
    for (const p of [...a.particles, ...b.particles]) {
      expect(p.x).toBe(50);
      expect(p.y).toBe(50);
      expect(p.size).toBeGreaterThan(0);
      expect(p.lifeMs).toBe(p.maxLifeMs);
      expect(Number.isFinite(p.vx) && Number.isFinite(p.vy)).toBe(true);
    }
  });

  it('supports every preset, custom count/colors and keeps the ring for merge/hit', () => {
    for (const preset of ['spark', 'confetti', 'coin', 'merge', 'hit', 'twinkle'] as const) {
      const s = burstFx(createFxState(9), { x: 10, y: 20, preset, count: 6, colors: ['#111111', '#222222'] });
      expect(s.particles.length).toBe(6);
      expect(s.particles.every((p) => p.color === '#111111' || p.color === '#222222')).toBe(true);
    }
    const merge = burstFx(createFxState(3), { x: 40, y: 60, preset: 'merge', scale: 1 });
    expect(merge.particles[0]?.shape).toBe('ring');
    expect(merge.particles[0]?.tag).toBe('merge');
    const hit = burstFx(createFxState(3), { x: 4, y: 5, preset: 'hit', count: 2 });
    expect(hit.particles.some((p) => p.shape === 'ring')).toBe(true);
  });

  it('scale 0 or motion 0 skips spawning and does not consume random state', () => {
    const base = createFxState(123);
    const zeroScale = burstFx(base, { x: 50, y: 50, scale: 0 });
    expect(zeroScale).toBe(base);
    const calm = createFxState(123, 0);
    const skipped = burstFx(calm, { x: 50, y: 50, preset: 'confetti' });
    expect(skipped).toBe(calm);
    expect(skipped.particles).toEqual([]);
    expect(skipped.rngState).toBe(123);
  });

  it('caps total particles at FX_MAX_PARTICLES', () => {
    let s = createFxState(5);
    for (let i = 0; i < 20; i++) s = burstFx(s, { x: 50, y: 50, preset: 'confetti' });
    expect(s.particles.length).toBe(FX_MAX_PARTICLES);
    const again = burstFx(s, { x: 50, y: 50, preset: 'spark' });
    expect(again).toBe(s);
  });

  it('steps particles with gravity and drag, expires life and clamps dt', () => {
    let s = burstFx(createFxState(4), { x: 50, y: 50, preset: 'confetti', count: 3 });
    const first = s.particles[0];
    if (!first) throw new Error('expected particle');
    const moved = stepFx(s, 100);
    const p1 = moved.particles[0];
    expect(p1).toBeTruthy();
    expect(p1?.lifeMs).toBeCloseTo((first.lifeMs) - 100, 6);
    expect(p1?.rot).not.toBe(first.rot);
    // Long dt is clamped to 250ms.
    const giant = stepFx(s, 10000);
    const clamped = stepFx(s, 250);
    expect(giant.elapsedMs).toBe(250);
    expect(giant.particles[0]?.x).toBeCloseTo(clamped.particles[0]?.x ?? NaN, 6);
    expect(giant.particles[0]?.y).toBeCloseTo(clamped.particles[0]?.y ?? NaN, 6);
    let after = s;
    for (let i = 0; i < 10; i++) after = stepFx(after, 250);
    expect(after.particles).toEqual([]);
    expect(after.pops).toEqual([]);
    expect(isFxIdle(after)).toBe(true);
  });

  it('stepFx ignores non-positive or invalid dt without allocating', () => {
    const s = burstFx(createFxState(4), { x: 50, y: 50 });
    expect(stepFx(s, 0)).toBe(s);
    expect(stepFx(s, -5)).toBe(s);
    expect(stepFx(s, Number.NaN)).toBe(s);
  });

  it('popFx adds floating text, truncates long text and keeps the newest 12', () => {
    let s = createFxState(1);
    s = popFx(s, '完美 +100', { x: 12.3456, y: 99, tone: 'gold' });
    expect(s.pops).toHaveLength(1);
    expect(s.pops[0]).toMatchObject({ text: '完美 +100', x: 12.3456, y: 99, tone: 'gold', lifeMs: 780, maxLifeMs: 780 });
    expect(popFx(s, '', { x: 1, y: 1 })).toBe(s);
    const long = popFx(s, '12345678901234567890', { x: 0, y: 0 });
    expect(long.pops[long.pops.length - 1]?.text).toBe('1234567890123456');
    for (let i = 0; i < 20; i++) s = popFx(s, `+${i}`, { x: i, y: i, lifeMs: 400 });
    expect(s.pops.length).toBe(FX_MAX_POPS);
    expect(s.pops[s.pops.length - 1]?.text).toBe('+19');
    expect(s.pops[0]?.text).toBe('+8');
  });

  it('shake takes the strongest amplitude/longest duration and decays to zero', () => {
    let s = createFxState(1);
    s = shakeFx(s, 3, 300);
    expect(s.shake).toEqual({ amplitude: 3, remainingMs: 300, durationMs: 300 });
    s = shakeFx(s, 5, 200);
    expect(s.shake.amplitude).toBe(5);
    expect(s.shake.remainingMs).toBe(300);
    const offset = shakeOffset(s);
    expect(Math.abs(offset.x)).toBeLessThanOrEqual(5);
    expect(Math.abs(offset.y)).toBeLessThanOrEqual(4);
    s = stepFx(s, 250);
    s = stepFx(s, 250);
    expect(s.shake.remainingMs).toBe(0);
    expect(shakeOffset(s)).toEqual({ x: 0, y: 0, rot: 0 });
    expect(shakeFx(s, 0, 100)).toBe(s);
    expect(shakeFx(createFxState(1, 0), 5, 300).shake.remainingMs).toBe(0);
  });

  it('flashFx sets alpha that decays linearly and respects reduced motion', () => {
    let s = flashFx(createFxState(1), '#ff0000', 400);
    expect(flashAlpha(s)).toBeCloseTo(0.35, 6);
    s = stepFx(s, 200);
    expect(flashAlpha(s)).toBeCloseTo(0.175, 6);
    s = stepFx(s, 200);
    expect(flashAlpha(s)).toBe(0);
    expect(s.flash.remainingMs).toBe(0);
    const calm = createFxState(1, 0);
    expect(flashFx(calm, '#fff', 300)).toBe(calm);
  });

  it('computes particle opacity/scale and pop progress curves', () => {
    expect(particleOpacity({ lifeMs: 1000, maxLifeMs: 1000 })).toBe(1);
    expect(particleOpacity({ lifeMs: 175, maxLifeMs: 1000 })).toBeCloseTo(0.5, 6);
    expect(particleOpacity({ lifeMs: 0, maxLifeMs: 1000 })).toBe(0);
    expect(particleScale({ shape: 'dot', lifeMs: 1000, maxLifeMs: 1000 })).toBe(1);
    expect(particleScale({ shape: 'ring', lifeMs: 1000, maxLifeMs: 1000 })).toBeCloseTo(0.5, 6);
    expect(particleScale({ shape: 'ring', lifeMs: 1, maxLifeMs: 1000 })).toBeCloseTo(1.8986, 3);
    expect(popProgress({ lifeMs: 250, maxLifeMs: 1000 })).toBe(0.25);
    expect(popProgress({ lifeMs: -5, maxLifeMs: 1000 })).toBe(0);
  });

  it('a scripted chain of bursts/pop/shake/step stays reproducible', () => {
    const run = () => {
      let s = createFxState(99);
      s = burstFx(s, { x: 30, y: 40, preset: 'spark', count: 5 });
      s = popFx(s, '完美', { x: 30, y: 36, tone: 'good' });
      s = shakeFx(s, 2.5, 180);
      s = flashFx(s, '#fde047', 120);
      for (let i = 0; i < 6; i++) s = stepFx(s, 50);
      s = burstFx(s, { x: 60, y: 70, preset: 'merge' });
      for (let i = 0; i < 20; i++) s = stepFx(s, 50);
      return s;
    };
    const a = run();
    const b = run();
    expect(a).toEqual(b);
    expect(isFxIdle(a)).toBe(true);
    expect(a.elapsedMs).toBe(1300);
  });
});