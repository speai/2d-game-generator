import { describe, expect, it } from 'vitest';
import {
  GROW_COMBO_WINDOW_MS,
  GROW_DIFF_SPEC,
  GROW_INVULN_MS,
  GROW_PLAYER_MAX_R,
  GROW_PLAYER_START_R,
  GROW_TIER_POINTS,
  GROW_TIER_RADIUS,
  arcadeGrowSignature,
  createStateArcadeGrow,
  dispatchArcadeGrow,
  growBaseSpeed,
  growComboMultiplier,
  growPlayerRadius,
  growSizeLevel,
  growRelation,
  normalizeConfigArcadeGrow,
  type GrowFish,
  type StateArcadeGrow,
} from '../src/index';

function run(state: StateArcadeGrow, ms: number, step = 50): { state: StateArcadeGrow; events: string[] } {
  let s = state;
  const events: string[] = [];
  for (let t = 0; t < ms; t += step) {
    const res = dispatchArcadeGrow(s, { type: 'tick', ms: step });
    s = res.state;
    events.push(...res.events);
  }
  return { state: s, events };
}

function preyOf(state: StateArcadeGrow): GrowFish {
  const f = state.fish.find((x) => growRelation(x.r, state.player.r) === 'prey');
  if (!f) throw new Error('no prey fish');
  return f;
}

function predatorOf(state: StateArcadeGrow): GrowFish {
  const f = state.fish.find((x) => growRelation(x.r, state.player.r) === 'predator');
  if (!f) throw new Error('no predator fish');
  return f;
}

describe('kernel-arcade-grow', () => {
  it('normalizes duration and difficulty with defaults', () => {
    expect(normalizeConfigArcadeGrow(undefined)).toEqual({ duration: '60', difficulty: 'normal' });
    expect(normalizeConfigArcadeGrow({ duration: '90', difficulty: 'easy' })).toEqual({ duration: '90', difficulty: 'easy' });
    expect(normalizeConfigArcadeGrow({ duration: '30', difficulty: 'hard' })).toEqual({ duration: '60', difficulty: 'hard' });
    expect(normalizeConfigArcadeGrow({ difficulty: 'nightmare' })).toEqual({ duration: '60', difficulty: 'normal' });
  });

  it('creates a full arena inside bounds with a centred player', () => {
    const s = createStateArcadeGrow();
    expect(s.status).toBe('playing');
    expect(s.duration).toBe('60');
    expect(s.difficulty).toBe('normal');
    expect(s.totalMs).toBe(60000);
    expect(s.remainingMs).toBe(60000);
    expect(s.lives).toBe(GROW_DIFF_SPEC.normal.lives);
    expect(s.fish).toHaveLength(GROW_DIFF_SPEC.normal.fish);
    expect(s.player).toMatchObject({ x: 50, y: 50, targetX: 50, targetY: 50, r: GROW_PLAYER_START_R, dir: 1 });
    const ids = new Set(s.fish.map((f) => f.id));
    expect(ids.size).toBe(s.fish.length);
    for (const f of s.fish) {
      expect(f.r).toBe(GROW_TIER_RADIUS[f.tier]);
      expect(f.x).toBeGreaterThanOrEqual(f.r);
      expect(f.x).toBeLessThanOrEqual(100 - f.r);
      expect(f.y).toBeGreaterThanOrEqual(f.r);
      expect(f.y).toBeLessThanOrEqual(100 - f.r);
      expect(Math.hypot(f.vx, f.vy)).toBeGreaterThan(1);
    }
    expect(arcadeGrowSignature(s)).toBe('60:normal');
  });

  it('applies difficulty and duration specs', () => {
    const easy = createStateArcadeGrow({ duration: '90', difficulty: 'easy' });
    expect(easy.totalMs).toBe(90000);
    expect(easy.fish).toHaveLength(12);
    expect(easy.lives).toBe(3);
    const hard = createStateArcadeGrow({ duration: '60', difficulty: 'hard' });
    expect(hard.fish).toHaveLength(18);
    expect(hard.lives).toBe(2);
    expect(arcadeGrowSignature(hard)).toBe('60:hard');
  });

  it('classifies fish as prey, neutral or predator by relative size', () => {
    expect(growRelation(2.1, 4.2)).toBe('prey');
    expect(growRelation(3.6, 4.2)).toBe('prey');
    expect(growRelation(4.2, 4.2)).toBe('neutral');
    expect(growRelation(4.6, 4.2)).toBe('predator');
    expect(growRelation(9.6, 4.2)).toBe('predator');
    // After two meals (r = 4.84, prey line 4.55) the 4.6 fish is still a rival; the third meal flips it to prey.
    expect(growRelation(4.6, growPlayerRadius(2))).toBe('neutral');
    expect(growRelation(4.6, growPlayerRadius(3))).toBe('prey');
    expect(growPlayerRadius(0)).toBe(GROW_PLAYER_START_R);
    expect(growPlayerRadius(1000)).toBe(GROW_PLAYER_MAX_R);
  });

  it('maps meals eaten to the six size levels', () => {
    expect(growSizeLevel(0)).toBe(1);
    expect(growSizeLevel(1)).toBe(2);
    expect(growSizeLevel(2)).toBe(2);
    expect(growSizeLevel(3)).toBe(3);
    expect(growSizeLevel(5)).toBe(3);
    expect(growSizeLevel(6)).toBe(4);
    expect(growSizeLevel(10)).toBe(5);
    expect(growSizeLevel(15)).toBe(6);
    expect(growSizeLevel(99)).toBe(6);
  });

  it('caps the combo multiplier at x3 and slows giants down', () => {
    expect(growComboMultiplier(1)).toBe(1);
    expect(growComboMultiplier(2)).toBe(1.25);
    expect(growComboMultiplier(3)).toBe(1.5);
    expect(growComboMultiplier(9)).toBe(3);
    expect(growComboMultiplier(30)).toBe(3);
    expect(growBaseSpeed(0)).toBe(13);
    expect(growBaseSpeed(6)).toBeCloseTo(6.4, 6);
    expect(growBaseSpeed(99)).toBeCloseTo(6.4, 6);
  });

  it('clamps move targets and ignores invalid coordinates', () => {
    const s = createStateArcadeGrow();
    const moved = dispatchArcadeGrow(s, { type: 'move', x: 150, y: -20 });
    expect(moved.state.player.targetX).toBe(100);
    expect(moved.state.player.targetY).toBe(0);
    const bad = dispatchArcadeGrow(moved.state, { type: 'move', x: Number.NaN, y: 10 });
    expect(bad.state).toBe(moved.state);
    const same = dispatchArcadeGrow(moved.state, { type: 'move', x: 100, y: 0 });
    expect(same.state).toBe(moved.state);
  });

  it('swims toward the target at the difficulty speed and faces the direction', () => {
    let s = createStateArcadeGrow({ difficulty: 'easy' });
    s = dispatchArcadeGrow(s, { type: 'move', x: 20, y: 50 }).state;
    s = run(s, 500).state;
    // 44 u/s * 0.5 s = 22 units to the left
    expect(s.player.x).toBeCloseTo(28, 0);
    expect(s.player.y).toBeCloseTo(50, 5);
    expect(s.player.dir).toBe(-1);
    s = run(s, 1000).state;
    expect(s.player.x).toBe(20);
    expect(s.player.y).toBe(50);
  });

  it('counts the clock down and ends on time', () => {
    // Plenty of hearts so a stray bite cannot end the round before the clock does.
    const s: StateArcadeGrow = { ...createStateArcadeGrow({ duration: '60' }), lives: 999 };
    const r = run(s, 61000, 500);
    expect(r.state.status).toBe('over');
    expect(r.state.endedReason).toBe('time');
    expect(r.state.remainingMs).toBe(0);
    expect(r.state.lastEvent).toBe('over');
    expect(r.state.lastReason).toBe('time');
    expect(r.events).toContain('over');
    // Frozen after the round ends.
    const after = dispatchArcadeGrow(r.state, { type: 'tick', ms: 100 });
    expect(after.state).toBe(r.state);
  });

  it('eats a smaller fish, scores it, grows and respawns a replacement', () => {
    const s = createStateArcadeGrow({ difficulty: 'easy' });
    const prey = preyOf(s);
    const before = s.fish.length;
    const staged: StateArcadeGrow = {
      ...s,
      fish: s.fish.map((f) => (f.id === prey.id ? { ...f, x: s.player.x, y: s.player.y, vx: 0, vy: 0 } : f)),
    };
    const res = dispatchArcadeGrow(staged, { type: 'tick', ms: 16 });
    expect(res.events).toEqual(['eat']);
    expect(res.state.eaten).toBe(1);
    const base = GROW_TIER_POINTS[prey.tier] as number;
    expect(res.state.score).toBe(base);
    expect(res.state.lastPoints).toBe(base);
    expect(res.state.lastTier).toBe(prey.tier);
    expect(res.state.combo).toBe(1);
    expect(res.state.bestCombo).toBe(1);
    expect(res.state.lastEvent).toBe('eat');
    expect(res.state.player.r).toBeCloseTo(growPlayerRadius(1), 6);
    expect(res.state.fish).toHaveLength(before);
    expect(res.state.fish.some((f) => f.id === prey.id)).toBe(false);
  });

  it('raises the combo multiplier for quick consecutive meals and resets after the window', () => {
    let s = createStateArcadeGrow({ difficulty: 'easy' });
    const feed = (state: StateArcadeGrow): StateArcadeGrow => {
      const prey = preyOf(state);
      const staged: StateArcadeGrow = {
        ...state,
        fish: state.fish.map((f) => (f.id === prey.id ? { ...f, x: state.player.x, y: state.player.y, vx: 0, vy: 0 } : f)),
      };
      return dispatchArcadeGrow(staged, { type: 'tick', ms: 16 }).state;
    };
    s = feed(s);
    expect(s.combo).toBe(1);
    expect(s.comboMs).toBeGreaterThan(GROW_COMBO_WINDOW_MS - 100);
    const firstPoints = s.lastPoints;
    s = feed(s);
    expect(s.combo).toBe(2);
    expect(s.bestCombo).toBe(2);
    expect(s.lastPoints).toBe(Math.round((GROW_TIER_POINTS[s.lastTier] as number) * 1.25));
    expect(s.score).toBe(firstPoints + s.lastPoints);
    // Expire the combo window without eating: the next meal starts again at x1.
    const expired: StateArcadeGrow = { ...s, comboMs: 0 };
    const fresh = feed(expired);
    expect(fresh.combo).toBe(1);
    expect(fresh.lastPoints).toBe(GROW_TIER_POINTS[fresh.lastTier] as number);
    expect(fresh.bestCombo).toBe(2);
  });

  it('loses a heart and gains invulnerability when bumping a bigger fish', () => {
    const s = createStateArcadeGrow({ difficulty: 'easy' });
    const pred = predatorOf(s);
    const hitOnce = (state: StateArcadeGrow): StateArcadeGrow => {
      const p = predatorOf(state);
      const staged: StateArcadeGrow = {
        ...state,
        fish: state.fish.map((f) => (f.id === p.id ? { ...f, x: state.player.x, y: state.player.y, vx: 0, vy: 0 } : f)),
      };
      return dispatchArcadeGrow(staged, { type: 'tick', ms: 16 }).state;
    };
    const first = dispatchArcadeGrow(
      { ...s, fish: s.fish.map((f) => (f.id === pred.id ? { ...f, x: s.player.x, y: s.player.y, vx: 0, vy: 0 } : f)) },
      { type: 'tick', ms: 16 },
    );
    expect(first.events).toEqual(['hit']);
    expect(first.state.lives).toBe(2);
    expect(first.state.hits).toBe(1);
    expect(first.state.invulnMs).toBeGreaterThan(GROW_INVULN_MS - 40);
    expect(first.state.lastEvent).toBe('hit');
    expect(first.state.lastTier).toBe(pred.tier);
    expect(first.state.combo).toBe(0);
    // Still invulnerable: a second bump does nothing.
    const second = hitOnce(first.state);
    expect(second.lives).toBe(2);
    expect(second.hits).toBe(1);
    // Invulnerability over: the next bump costs another heart.
    const third = hitOnce({ ...second, invulnMs: 0 });
    expect(third.lives).toBe(1);
    expect(third.hits).toBe(2);
  });

  it('lets a hit override a same-tick meal so the combo resets and hit stays the last event', () => {
    const s = createStateArcadeGrow({ difficulty: 'easy' });
    const prey = preyOf(s);
    const pred = predatorOf(s);
    const staged: StateArcadeGrow = {
      ...s,
      combo: 1,
      comboMs: 900,
      bestCombo: 1,
      fish: s.fish.map((f) =>
        f.id === prey.id || f.id === pred.id ? { ...f, x: s.player.x, y: s.player.y, vx: 0, vy: 0 } : f,
      ),
    };
    const res = dispatchArcadeGrow(staged, { type: 'tick', ms: 16 });
    expect(res.events).toContain('eat');
    expect(res.events[res.events.length - 1]).toBe('hit');
    expect(res.state.eaten).toBe(1);
    expect(res.state.score).toBeGreaterThan(0);
    expect(res.state.hits).toBe(1);
    expect(res.state.lives).toBe(2);
    expect(res.state.combo).toBe(0);
    expect(res.state.lastEvent).toBe('hit');
    expect(res.state.lastPoints).toBe(0);
    expect(res.state.invulnMs).toBeGreaterThan(GROW_INVULN_MS - 40);
  });

  it('ends the round with a hit once hearts run out', () => {
    const s = createStateArcadeGrow({ difficulty: 'easy' });
    const pred = predatorOf(s);
    const staged: StateArcadeGrow = {
      ...s,
      lives: 1,
      fish: s.fish.map((f) => (f.id === pred.id ? { ...f, x: s.player.x, y: s.player.y, vx: 0, vy: 0 } : f)),
    };
    const res = dispatchArcadeGrow(staged, { type: 'tick', ms: 16 });
    expect(res.events).toEqual(['hit', 'over']);
    expect(res.state.status).toBe('over');
    expect(res.state.endedReason).toBe('hit');
    expect(res.state.lives).toBe(0);
    expect(res.state.lastEvent).toBe('over');
    expect(res.state.lastReason).toBe('hit');
    expect(res.state.lastTier).toBe(pred.tier);
  });

  it('steers hard-mode predators toward the player while easy fish cruise straight', () => {
    const place = (difficulty: 'easy' | 'hard'): { start: StateArcadeGrow; id: number } => {
      const s = createStateArcadeGrow({ difficulty });
      const pred = predatorOf(s);
      const fish = s.fish.map((f) => ({ ...f, x: 90, y: 90, vx: 0, vy: 0 }));
      const target = fish.find((f) => f.id === pred.id) as GrowFish;
      // Put the predator 18 units to the right of the player, swimming away to the right.
      target.x = 68;
      target.y = 50;
      target.vx = 8;
      target.vy = 0;
      return { start: { ...s, fish }, id: pred.id };
    };
    const easy = place('easy');
    const hard = place('hard');
    const easyAfter = run(easy.start, 800).state;
    const hardAfter = run(hard.start, 800).state;
    const easyFish = easyAfter.fish.find((f) => f.id === easy.id) as GrowFish;
    const hardFish = hardAfter.fish.find((f) => f.id === hard.id) as GrowFish;
    expect(easyAfter.eaten).toBe(0);
    expect(hardAfter.eaten).toBe(0);
    expect(easyFish.x).toBeGreaterThan(68);
    expect(Math.hypot(hardFish.x - hardAfter.player.x, hardFish.y - hardAfter.player.y)).toBeLessThan(
      Math.hypot(easyFish.x - easyAfter.player.x, easyFish.y - easyAfter.player.y),
    );
  });

  it('is deterministic for the same seed and varies between seeds', () => {
    const a = createStateArcadeGrow({ duration: '90', difficulty: 'normal' }, 424242);
    const b = createStateArcadeGrow({ duration: '90', difficulty: 'normal' }, 424242);
    const c = createStateArcadeGrow({ duration: '90', difficulty: 'normal' }, 777777);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a.fish)).not.toBe(JSON.stringify(c.fish));
    expect(run(a, 2000).state.elapsedMs).toBe(2000);
    expect(JSON.stringify(run(a, 2000).state.fish)).toBe(JSON.stringify(run(b, 2000).state.fish));
  });

  it('resets to the same seed, config and full clock', () => {
    const s = run(createStateArcadeGrow({ duration: '90', difficulty: 'hard' }, 555), 3000).state;
    const res = dispatchArcadeGrow(s, { type: 'reset' });
    expect(res.events).toEqual(['reset']);
    expect(res.state.lastEvent).toBe('reset');
    expect(res.state.seed).toBe(555);
    expect(res.state.duration).toBe('90');
    expect(res.state.difficulty).toBe('hard');
    expect(res.state.score).toBe(0);
    expect(res.state.eaten).toBe(0);
    expect(res.state.lives).toBe(GROW_DIFF_SPEC.hard.lives);
    expect(res.state.remainingMs).toBe(90000);
    const fresh = createStateArcadeGrow({ duration: '90', difficulty: 'hard' }, 555);
    expect(JSON.stringify(res.state.fish)).toBe(JSON.stringify(fresh.fish));
  });

  it('keeps the arena stocked and fish bounded during long runs', () => {
    const r = run(createStateArcadeGrow({ difficulty: 'normal', duration: '60' }, 31415), 12000, 100);
    expect(r.state.fish.length).toBe(GROW_DIFF_SPEC.normal.fish);
    for (const f of r.state.fish) {
      expect(f.x).toBeGreaterThanOrEqual(f.r - 0.01);
      expect(f.x).toBeLessThanOrEqual(100 - f.r + 0.01);
      expect(f.y).toBeGreaterThanOrEqual(f.r - 0.01);
      expect(f.y).toBeLessThanOrEqual(100 - f.r + 0.01);
    }
    expect(r.state.elapsedMs).toBe(12000);
  });

  it('respawns replacements at least 26 units away from the player, even after edge meals', () => {
    let checked = 0;
    const unsafe: Array<{ seed: number; id: number; d: number }> = [];
    for (let seed = 1; seed <= 40; seed += 1) {
      let state = createStateArcadeGrow({ duration: '90', difficulty: 'easy' }, seed * 7919 + 13);
      let seen = new Set(state.fish.map((f) => f.id));
      const startSeed = state.seed;
      for (let t = 0; t < 24000 && state.status === 'playing'; t += 50) {
        const { player } = state;
        // Alternate between lurking on the top edge near the centre (the old blind mirror's blind spot)
        // and chasing the nearest prey so meals — and therefore respawns — keep happening.
        const prey = state.fish
          .filter((f) => growRelation(f.r, player.r) === 'prey')
          .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
        const nearPrey = prey && Math.hypot(prey.x - player.x, prey.y - player.y) < 32;
        const target = nearPrey && prey ? { x: prey.x + prey.vx * 0.2, y: prey.y + prey.vy * 0.2 } : { x: 61, y: 6 };
        state = dispatchArcadeGrow(state, { type: 'move', x: target.x, y: target.y }).state;
        state = dispatchArcadeGrow(state, { type: 'tick', ms: 50 }).state;
        for (const f of state.fish) {
          if (seen.has(f.id)) continue;
          checked += 1;
          const d = Math.hypot(f.x - state.player.x, f.y - state.player.y);
          if (d < 26 - 0.01) unsafe.push({ seed: startSeed, id: f.id, d });
        }
        seen = new Set(state.fish.map((f) => f.id));
      }
    }
    expect(checked).toBeGreaterThan(80);
    expect(unsafe).toEqual([]);
  });
});