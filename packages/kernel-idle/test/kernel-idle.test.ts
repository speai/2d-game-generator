import { describe, expect, it } from 'vitest';
import {
  HOUR_MS,
  IDLE_PACES,
  IDLE_THEMES,
  IDLE_THEME_IDS,
  IDLE_UPGRADE_IDS,
  KERNEL_ID,
  PRESTIGE_MIN_RUN_EARNED,
  createIdleState,
  idleStats,
  kernelIdle,
  normalizeConfigIdle,
  upgradeCost,
  type CommandIdle,
  type EventIdle,
  type StateIdle,
} from '../src/index';

function withState(patch: Partial<StateIdle>): StateIdle {
  return { ...createIdleState({ theme: 'bakery', pace: 'relaxed' }), ...patch };
}

function run(state: StateIdle, cmds: CommandIdle[]): StateIdle {
  let s = state;
  for (const cmd of cmds) s = kernelIdle.dispatch(s, cmd).state;
  return s;
}

describe('idle theme and pace definitions', () => {
  it('provides three themes with four upgrades each and sane growth', () => {
    expect(IDLE_THEME_IDS).toEqual(['bakery', 'garden', 'mine']);
    for (const id of IDLE_THEME_IDS) {
      const theme = IDLE_THEMES[id];
      expect(theme.id).toBe(id);
      expect(theme.label.length).toBeGreaterThan(0);
      expect(theme.unit.length).toBeGreaterThan(0);
      expect(theme.upgrades.map((u) => u.id)).toEqual([...IDLE_UPGRADE_IDS]);
      for (const u of theme.upgrades) {
        expect(u.baseCost).toBeGreaterThan(0);
        expect(u.growth).toBeGreaterThan(1);
        expect(u.name.length).toBeGreaterThan(0);
        expect(u.desc).toContain(theme.unit);
      }
      const click = theme.upgrades[0];
      expect(click.clickAdd).toBe(1);
      expect(theme.upgrades[1]?.perSec).toBe(0.5);
      expect(theme.upgrades[2]?.perSec).toBe(3);
      expect(theme.upgrades[3]?.perSec).toBe(16);
    }
  });

  it('trades income multiplier against offline cap across paces', () => {
    expect(IDLE_PACES.relaxed.offlineCapMs).toBe(12 * HOUR_MS);
    expect(IDLE_PACES.normal.offlineCapMs).toBe(8 * HOUR_MS);
    expect(IDLE_PACES.brisk.offlineCapMs).toBe(4 * HOUR_MS);
    expect(IDLE_PACES.relaxed.mult).toBeLessThan(IDLE_PACES.normal.mult);
    expect(IDLE_PACES.normal.mult).toBeLessThan(IDLE_PACES.brisk.mult);
  });

  it('normalizes unknown config values to defaults', () => {
    expect(normalizeConfigIdle()).toEqual({ theme: 'bakery', pace: 'normal' });
    expect(normalizeConfigIdle({ theme: 'mine', pace: 'brisk' })).toEqual({ theme: 'mine', pace: 'brisk' });
    expect(normalizeConfigIdle({ theme: 'space' as never, pace: 'fast' as never })).toEqual({ theme: 'bakery', pace: 'normal' });
  });
});

describe('initial state and tapping', () => {
  it('starts empty with all upgrades at level zero', () => {
    const s = kernelIdle.createInitialState(1, { theme: 'garden', pace: 'normal' });
    expect(s).toEqual({
      theme: 'garden',
      pace: 'normal',
      coins: 0,
      totalEarned: 0,
      runEarned: 0,
      clicks: 0,
      buys: 0,
      levels: { click: 0, gen1: 0, gen2: 0, gen3: 0 },
      stars: 0,
      prestiges: 0,
      status: 'playing',
    });
    expect(kernelIdle.id).toBe(KERNEL_ID);
    expect(kernelIdle.mode).toBe('real-time');
    expect(kernelIdle.isTerminal(s)).toBe(false);
    expect(kernelIdle.score(s)).toBe(0);
  });

  it('tapping adds click power scaled by pace and tracks counters', () => {
    const relaxed = createIdleState({ theme: 'bakery', pace: 'relaxed' });
    const res = kernelIdle.dispatch(relaxed, { type: 'click' });
    expect(res.events[0]).toEqual({ type: 'click', gained: 1 });
    expect(res.state.coins).toBe(1);
    expect(res.state.clicks).toBe(1);
    expect(res.state.runEarned).toBe(1);
    expect(res.state.totalEarned).toBe(1);

    const normal = createIdleState({ theme: 'bakery', pace: 'normal' });
    const res2 = kernelIdle.dispatch(normal, { type: 'click' });
    expect(res2.state.coins).toBeCloseTo(1.25, 10);
    expect(res2.state.clicks).toBe(1);
  });
});

describe('upgrades', () => {
  it('blocks purchases when coins are short or id is unknown', () => {
    const s = createIdleState({ theme: 'bakery', pace: 'relaxed' });
    const poor = kernelIdle.dispatch(s, { type: 'buy', id: 'click' });
    expect(poor.events[0]).toEqual({ type: 'invalid', reason: 'poor' });
    expect(poor.state).toBe(s);
    const unknown = kernelIdle.dispatch(s, { type: 'buy', id: 'rocket' });
    expect(unknown.events[0]).toEqual({ type: 'invalid', reason: 'unknown' });
    expect(upgradeCost(s, 'rocket')).toBeNull();
  });

  it('buys the click upgrade after 15 taps and raises click power', () => {
    let s = createIdleState({ theme: 'bakery', pace: 'relaxed' });
    s = run(s, Array.from({ length: 15 }, () => ({ type: 'click' }) as const));
    expect(s.coins).toBe(15);
    expect(upgradeCost(s, 'click')).toBe(15);
    const res = kernelIdle.dispatch(s, { type: 'buy', id: 'click' });
    expect(res.events[0]).toEqual({ type: 'buy', id: 'click', level: 1, cost: 15 });
    s = res.state;
    expect(s.coins).toBe(0);
    expect(s.levels.click).toBe(1);
    expect(s.buys).toBe(1);
    expect(idleStats(s).clickPower).toBe(2);
    expect(upgradeCost(s, 'click')).toBe(Math.ceil(15 * 1.18));
    const tap = kernelIdle.dispatch(s, { type: 'click' });
    expect(tap.state.coins).toBe(2);
  });

  it('buys generators and computes per-second income', () => {
    let s = withState({ coins: 1000 });
    s = run(s, [
      { type: 'buy', id: 'gen1' },
      { type: 'buy', id: 'gen1' },
      { type: 'buy', id: 'gen2' },
    ]);
    expect(s.coins).toBe(1000 - 25 - Math.ceil(25 * 1.14) - 140);
    expect(s.levels).toEqual({ click: 0, gen1: 2, gen2: 1, gen3: 0 });
    expect(idleStats(s).perSec).toBeCloseTo(0.5 * 2 + 3, 10);
    expect(upgradeCost(s, 'gen2')).toBe(Math.ceil(140 * 1.15));
  });
});

describe('ticking and offline payout', () => {
  it('tick adds income proportional to elapsed time and ignores bad dt', () => {
    const s = withState({ levels: { click: 0, gen1: 2, gen2: 0, gen3: 0 } }); // 1 /s
    const t1 = kernelIdle.tick!(s, 2000);
    expect(t1.events).toEqual([]);
    expect(t1.state.coins).toBeCloseTo(2, 10);
    expect(t1.state.runEarned).toBeCloseTo(2, 10);
    expect(t1.state.totalEarned).toBeCloseTo(2, 10);
    for (const bad of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      const res = kernelIdle.tick!(s, bad);
      expect(res.state).toBe(s);
      expect(res.events).toEqual([]);
    }
    const idle = createIdleState({ theme: 'bakery', pace: 'relaxed' });
    expect(kernelIdle.tick!(idle, 5000).state).toBe(idle);
  });

  it('collects offline income up to the pace cap', () => {
    const s = withState({
      theme: 'garden',
      pace: 'normal', // mult 1.25, cap 8h
      levels: { click: 0, gen1: 4, gen2: 0, gen3: 0 }, // 0.5*4*1.25 = 2.5 /s
    });
    expect(idleStats(s).perSec).toBeCloseTo(2.5, 10);
    const oneMinute = kernelIdle.dispatch(s, { type: 'collectOffline', elapsedMs: 60_000 });
    expect(oneMinute.events[0]).toEqual({ type: 'offline', gained: 150, seconds: 60, capped: false });
    expect(oneMinute.state.coins).toBe(150);
    expect(oneMinute.state.runEarned).toBe(150);
    expect(oneMinute.state.totalEarned).toBe(150);

    const huge = kernelIdle.dispatch(s, { type: 'collectOffline', elapsedMs: 100 * HOUR_MS });
    const ev = huge.events[0];
    expect(ev).toEqual({ type: 'offline', gained: 2.5 * 8 * 3600, seconds: 8 * 3600, capped: true });
    expect(huge.state.coins).toBe(2.5 * 8 * 3600);
    expect(kernelIdle.dispatch(s, { type: 'collectOffline', elapsedMs: 0 }).events[0]).toEqual({ type: 'invalid', reason: 'range' });
    expect(kernelIdle.dispatch(s, { type: 'collectOffline', elapsedMs: -5 }).events[0]).toEqual({ type: 'invalid', reason: 'range' });
  });

  it('offline collection pays nothing when there is no generator yet', () => {
    const s = createIdleState({ theme: 'mine', pace: 'brisk' });
    const res = kernelIdle.dispatch(s, { type: 'collectOffline', elapsedMs: 3_600_000 });
    expect(res.events[0]).toEqual({ type: 'offline', gained: 0, seconds: 3600, capped: false });
    expect(res.state).toBe(s);
  });
});

describe('prestige', () => {
  it('requires enough run earnings', () => {
    const s = withState({ runEarned: PRESTIGE_MIN_RUN_EARNED - 1 });
    const res = kernelIdle.dispatch(s, { type: 'prestige' });
    expect(res.events[0]).toEqual({ type: 'invalid', reason: 'not-enough' });
    expect(res.state).toBe(s);
  });

  it('converts run earnings into stars, resets upgrades and boosts all income', () => {
    const s = withState({
      coins: 500,
      runEarned: 25_000, // sqrt(25) = 5 stars
      totalEarned: 40_000,
      levels: { click: 2, gen1: 3, gen2: 1, gen3: 0 },
      stars: 2,
    });
    expect(idleStats(s).canPrestige).toBe(true);
    expect(idleStats(s).prestigeGain).toBe(5);
    const res = kernelIdle.dispatch(s, { type: 'prestige' });
    expect(res.events[0]).toEqual({ type: 'prestige', gained: 5, stars: 7 });
    const next = res.state;
    expect(next.stars).toBe(7);
    expect(next.prestiges).toBe(1);
    expect(next.coins).toBe(0);
    expect(next.runEarned).toBe(0);
    expect(next.totalEarned).toBe(40_000);
    expect(next.levels).toEqual({ click: 0, gen1: 0, gen2: 0, gen3: 0 });
    expect(idleStats(next).mult).toBeCloseTo(1.7, 10);
    expect(idleStats(next).clickPower).toBeCloseTo(1.7, 10);
    expect(kernelIdle.score(next)).toBe(40_000);

    const boosted = { ...next, levels: { click: 0, gen1: 2, gen2: 0, gen3: 0 } };
    expect(idleStats(boosted).perSec).toBeCloseTo(1 * 1.7, 10);
    const t = kernelIdle.tick!(boosted, 1000);
    expect(t.state.coins).toBeCloseTo(1.7, 10);
  });

  it('accumulates stars over multiple prestiges', () => {
    let s = withState({ runEarned: 20_000 }); // floor(sqrt(20)) = 4
    s = kernelIdle.dispatch(s, { type: 'prestige' }).state;
    expect(s.stars).toBe(4);
    s = { ...s, runEarned: 81_000 }; // floor(sqrt(81)) = 9
    s = kernelIdle.dispatch(s, { type: 'prestige' }).state;
    expect(s.stars).toBe(13);
    expect(s.prestiges).toBe(2);
  });
});

describe('checksum', () => {
  it('changes with taps, purchases and prestige but is stable otherwise', () => {
    const a = withState({});
    const b = withState({});
    expect(kernelIdle.checksum(a)).toBe(kernelIdle.checksum(b));
    const tapped = kernelIdle.dispatch(a, { type: 'click' }).state;
    expect(kernelIdle.checksum(tapped)).not.toBe(kernelIdle.checksum(a));
    const rich = withState({ coins: 500 });
    const bought = kernelIdle.dispatch(rich, { type: 'buy', id: 'gen1' }).state;
    expect(kernelIdle.checksum(bought)).not.toBe(kernelIdle.checksum(rich));
    const otherTheme = kernelIdle.createInitialState(1, { theme: 'mine', pace: 'relaxed' });
    expect(kernelIdle.checksum(otherTheme)).not.toBe(kernelIdle.checksum(a));
  });

  it('a round trip of commands never produces negative balances', () => {
    let s = createIdleState({ theme: 'mine', pace: 'brisk' });
    const cmds: CommandIdle[] = [
      ...Array.from({ length: 30 }, () => ({ type: 'click' }) as const),
      { type: 'buy', id: 'gen1' },
      { type: 'buy', id: 'click' },
      { type: 'collectOffline', elapsedMs: 30_000 },
      { type: 'buy', id: 'gen1' },
    ];
    for (const c of cmds) {
      const res = kernelIdle.dispatch(s, c);
      const ev: EventIdle | undefined = res.events[0];
      expect(ev?.type).not.toBe('invalid');
      s = res.state;
      expect(s.coins).toBeGreaterThanOrEqual(0);
      expect(s.runEarned).toBeGreaterThanOrEqual(0);
    }
    expect(s.clicks).toBe(30);
    expect(s.levels.gen1).toBeGreaterThanOrEqual(1);
  });
});