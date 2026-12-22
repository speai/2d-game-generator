import { describe, expect, it } from 'vitest';
import {
  PET_GROW_XP,
  PET_LEVEL_XP,
  PET_LEVEL_NAMES,
  createStateIdlePet,
  dispatchIdlePet,
  idlePetSignature,
  normalizeConfigIdlePet,
  petLevelForXp,
  petLevelName,
  petMood,
  type StateIdlePet,
} from '../src/index';

describe('kernel-idle-pet', () => {
  it('normalizes pet and theme config with defaults', () => {
    expect(normalizeConfigIdlePet(undefined)).toEqual({ pet: 'cat', theme: 'cozy' });
    expect(normalizeConfigIdlePet({ pet: 'dog', theme: 'garden' })).toEqual({ pet: 'dog', theme: 'garden' });
    expect(normalizeConfigIdlePet({ pet: 'rabbit' })).toEqual({ pet: 'rabbit', theme: 'cozy' });
    expect(normalizeConfigIdlePet({ pet: 'dragon', theme: 'space' })).toEqual({ pet: 'cat', theme: 'cozy' });
  });

  it('starts with balanced meters, level 1 and zero xp', () => {
    const s = createStateIdlePet({ pet: 'dog', theme: 'garden' });
    expect(s.pet).toBe('dog');
    expect(s.theme).toBe('garden');
    expect(s.satiety).toBe(70);
    expect(s.mood).toBe(70);
    expect(s.hygiene).toBe(70);
    expect(s.energy).toBe(80);
    expect(s.sleeping).toBe(false);
    expect(s.xp).toBe(0);
    expect(s.level).toBe(1);
    expect(s.careCount).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.lastEvent).toBe('');
    expect(idlePetSignature(s)).toBe('dog:garden');
  });

  it('maps xp to the five growth levels', () => {
    expect(PET_LEVEL_XP).toEqual([0, 12, 30, 55, 80]);
    expect(PET_LEVEL_NAMES).toHaveLength(5);
    expect(petLevelForXp(0)).toBe(1);
    expect(petLevelForXp(11)).toBe(1);
    expect(petLevelForXp(12)).toBe(2);
    expect(petLevelForXp(29)).toBe(2);
    expect(petLevelForXp(30)).toBe(3);
    expect(petLevelForXp(54)).toBe(3);
    expect(petLevelForXp(55)).toBe(4);
    expect(petLevelForXp(79)).toBe(4);
    expect(petLevelForXp(80)).toBe(5);
    expect(petLevelForXp(999)).toBe(5);
    expect(petLevelName(1)).toBe('幼崽');
    expect(petLevelName(5)).toBe('贴心伙伴');
  });

  it('feeding raises satiety, adds xp and refuses when already full', () => {
    const s = createStateIdlePet();
    const res = dispatchIdlePet(s, { type: 'care', kind: 'feed' });
    expect(res.events).toEqual(['feed']);
    expect(res.state.satiety).toBe(94);
    expect(res.state.mood).toBe(74);
    expect(res.state.hygiene).toBe(67);
    expect(res.state.xp).toBe(3);
    expect(res.state.lastGain).toBe(3);
    expect(res.state.lastEvent).toBe('feed');
    expect(res.state.careCount).toBe(1);
    expect(res.state.lastRefuse).toBe('');
    const res2 = dispatchIdlePet(res.state, { type: 'care', kind: 'feed' });
    expect(res2.state.satiety).toBe(100);
    expect(res2.state.xp).toBe(4);
    expect(res2.state.lastGain).toBe(1);
    const refused = dispatchIdlePet(res2.state, { type: 'care', kind: 'feed' });
    expect(refused.events).toEqual(['refuse']);
    expect(refused.state.lastEvent).toBe('refuse');
    expect(refused.state.lastRefuse).toBe('feed');
    expect(refused.state.lastGain).toBe(0);
    expect(refused.state.careCount).toBe(2);
  });

  it('playing raises mood but spends energy, satiety and hygiene', () => {
    const s = createStateIdlePet();
    const res = dispatchIdlePet(s, { type: 'care', kind: 'play' });
    expect(res.events).toEqual(['play']);
    expect(res.state.mood).toBe(92);
    expect(res.state.energy).toBe(66);
    expect(res.state.satiety).toBe(64);
    expect(res.state.hygiene).toBe(66);
    expect(res.state.xp).toBe(3);
    const tired: StateIdlePet = { ...s, energy: 10 };
    const refused = dispatchIdlePet(tired, { type: 'care', kind: 'play' });
    expect(refused.events).toEqual(['refuse']);
    expect(refused.state.lastRefuse).toBe('play');
    expect(refused.state.energy).toBe(10);
  });

  it('cleaning raises hygiene and refuses when already spotless', () => {
    const s = createStateIdlePet();
    const res = dispatchIdlePet(s, { type: 'care', kind: 'clean' });
    expect(res.events).toEqual(['clean']);
    expect(res.state.hygiene).toBe(98);
    expect(res.state.mood).toBe(72);
    expect(res.state.xp).toBe(3);
    const refused = dispatchIdlePet(res.state, { type: 'care', kind: 'clean' });
    expect(refused.events).toEqual(['refuse']);
    expect(refused.state.lastRefuse).toBe('clean');
    expect(refused.state.hygiene).toBe(98);
  });

  it('sleeping blocks care actions and ticking while asleep restores energy', () => {
    const s = createStateIdlePet();
    const asleep = dispatchIdlePet(s, { type: 'sleep' });
    expect(asleep.events).toEqual(['sleep']);
    expect(asleep.state.sleeping).toBe(true);
    expect(asleep.state.lastEvent).toBe('sleep');
    const blocked = dispatchIdlePet(asleep.state, { type: 'care', kind: 'feed' });
    expect(blocked.events).toEqual(['refuse']);
    expect(blocked.state.lastRefuse).toBe('feed');
    expect(blocked.state.satiety).toBe(70);
    const slept = dispatchIdlePet(asleep.state, { type: 'tick', ms: 60_000 });
    expect(slept.state.satiety).toBe(67.5);
    expect(slept.state.mood).toBe(68.5);
    expect(slept.state.hygiene).toBe(68);
    expect(slept.state.energy).toBe(98);
    expect(slept.state.elapsedMs).toBe(60_000);
    const awake = dispatchIdlePet(slept.state, { type: 'sleep' });
    expect(awake.events).toEqual(['wake']);
    expect(awake.state.sleeping).toBe(false);
    expect(awake.state.lastEvent).toBe('wake');
  });

  it('ticking while awake decays all meters and clamps at zero', () => {
    const s = createStateIdlePet();
    const t = dispatchIdlePet(s, { type: 'tick', ms: 60_000 });
    expect(t.events).toEqual([]);
    expect(t.state.satiety).toBe(65);
    expect(t.state.mood).toBe(65.5);
    expect(t.state.hygiene).toBe(66.5);
    expect(t.state.energy).toBe(75.5);
    expect(t.state.lastEvent).toBe('');
    const drained = dispatchIdlePet(t.state, { type: 'tick', ms: 10 * 60 * 60 * 1000 });
    expect(drained.state.satiety).toBe(0);
    expect(drained.state.mood).toBe(0);
    expect(drained.state.hygiene).toBe(0);
    expect(drained.state.energy).toBe(0);
    expect(dispatchIdlePet(s, { type: 'tick', ms: 0 }).state).toBe(s);
  });

  it('levels up when crossing an xp threshold and reports the event', () => {
    const base = createStateIdlePet();
    const almost: StateIdlePet = { ...base, xp: 10 };
    const res = dispatchIdlePet(almost, { type: 'care', kind: 'feed' });
    expect(res.state.xp).toBe(13);
    expect(res.state.level).toBe(2);
    expect(res.state.lastLevelUp).toBe(true);
    expect(res.events).toEqual(['feed', 'levelup']);
    expect(res.state.status).toBe('playing');
  });

  it('grows up at the last threshold and then ignores further care and ticks', () => {
    const base = createStateIdlePet();
    const near: StateIdlePet = { ...base, xp: PET_GROW_XP - 3, level: 4 };
    const res = dispatchIdlePet(near, { type: 'care', kind: 'feed' });
    expect(res.state.xp).toBe(PET_GROW_XP);
    expect(res.state.level).toBe(5);
    expect(res.state.status).toBe('grown');
    expect(res.state.endedReason).toBe('grown');
    expect(res.state.lastEvent).toBe('grown');
    expect(res.events).toEqual(['feed', 'levelup', 'grown']);
    const after = dispatchIdlePet(res.state, { type: 'care', kind: 'clean' });
    expect(after.events).toEqual([]);
    expect(after.state).toBe(res.state);
    const tick = dispatchIdlePet(res.state, { type: 'tick', ms: 60_000 });
    expect(tick.events).toEqual([]);
    expect(tick.state).toBe(res.state);
  });

  it('derives a readable mood from the meters', () => {
    const s = createStateIdlePet();
    expect(petMood(s)).toBe('happy');
    expect(petMood({ ...s, sleeping: true })).toBe('sleeping');
    expect(petMood({ ...s, satiety: 10 })).toBe('sad');
    expect(petMood({ ...s, satiety: 50, mood: 55, hygiene: 55, energy: 55 })).toBe('calm');
  });

  it('reset restores initial meters while keeping pet and theme', () => {
    let s = createStateIdlePet({ pet: 'rabbit', theme: 'garden' });
    s = dispatchIdlePet(s, { type: 'care', kind: 'feed' }).state;
    s = dispatchIdlePet(s, { type: 'sleep' }).state;
    const reset = dispatchIdlePet(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.lastEvent).toBe('reset');
    expect(reset.state.pet).toBe('rabbit');
    expect(reset.state.theme).toBe('garden');
    expect(reset.state.satiety).toBe(70);
    expect(reset.state.mood).toBe(70);
    expect(reset.state.hygiene).toBe(70);
    expect(reset.state.energy).toBe(80);
    expect(reset.state.sleeping).toBe(false);
    expect(reset.state.xp).toBe(0);
    expect(reset.state.level).toBe(1);
    expect(reset.state.careCount).toBe(0);
    expect(reset.state.elapsedMs).toBe(0);
    expect(reset.state.status).toBe('playing');
  });
});