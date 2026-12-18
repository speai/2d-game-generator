import { describe, expect, it } from 'vitest';
import {
  createStateJump,
  dispatchJump,
  jumpSpec,
  normalizeConfigJump,
  tickJump,
  type ConfigJump,
} from '../src/index';

const CFG: ConfigJump = { difficulty: 'normal', hero: 'fox' };

describe('kernel-jump', () => {
  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigJump()).toEqual({ difficulty: 'normal', hero: 'fox' });
    expect(normalizeConfigJump({ difficulty: 'hard', hero: 'penguin' })).toEqual({ difficulty: 'hard', hero: 'penguin' });
    expect(normalizeConfigJump({ difficulty: 'nope', hero: 'cat' })).toEqual({ difficulty: 'normal', hero: 'fox' });
  });

  it('generates deterministic platforms for the same seed', () => {
    const a = createStateJump(2026, CFG);
    const b = createStateJump(2026, CFG);
    expect(a.platforms).toEqual(b.platforms);
    expect(a.playerX).toBe(a.platforms[0]!.x + a.platforms[0]!.width / 2);
    const c = createStateJump(2027, CFG);
    expect(c.platforms).not.toEqual(a.platforms);
  });

  it('has friendly difficulty scaling', () => {
    const easy = jumpSpec({ difficulty: 'easy', hero: 'fox' });
    const hard = jumpSpec({ difficulty: 'hard', hero: 'fox' });
    expect(easy.chargeMs).toBeGreaterThan(hard.chargeMs);
    expect(easy.minWidth).toBeGreaterThan(hard.minWidth);
    expect(hard.powerDist).toBeGreaterThan(easy.powerDist);
  });

  it('charges while held and caps at 1', () => {
    let s = createStateJump(7, CFG);
    s = dispatchJump(s, { type: 'press' }).state;
    expect(s.charging).toBe(true);
    s = tickJump(s, 400).state;
    expect(s.charge).toBeCloseTo(0.5, 5);
    s = tickJump(s, 9999).state;
    expect(s.charge).toBe(1);
  });

  it('lands perfectly when charge aims at the next platform center', () => {
    let s = createStateJump(11, CFG);
    const spec = jumpSpec(s.config);
    const next = s.platforms[1]!;
    const center = next.x + next.width / 2;
    const needed = (center - s.playerX - spec.baseDist) / spec.powerDist;
    s = dispatchJump(s, { type: 'press' }).state;
    s = tickJump(s, needed * spec.chargeMs).state;
    const res = dispatchJump(s, { type: 'release' });
    const ev = res.events[0]!;
    expect(ev.type).toBe('jump');
    if (ev.type === 'jump') {
      expect(ev.landed).toBe(true);
      if (ev.landed) {
        expect(ev.perfect).toBe(true);
        expect(ev.scoreDelta).toBe(3);
      }
    }
    expect(res.state.index).toBe(1);
    expect(res.state.score).toBe(3);
    expect(res.state.combo).toBe(1);
    expect(res.state.platforms.length).toBeGreaterThanOrEqual(4);
  });

  it('ends the run when a jump misses the next platform', () => {
    let s = createStateJump(13, CFG);
    s = dispatchJump(s, { type: 'press' }).state;
    const res = dispatchJump(s, { type: 'release' });
    expect(res.state.status).toBe('over');
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
  });
});