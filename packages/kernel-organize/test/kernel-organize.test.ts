import { describe, expect, it } from 'vitest';
import {
  ORGANIZE_DIFFICULTIES,
  ORGANIZE_DIFFICULTY_ORDER,
  ORGANIZE_SCENES,
  ORGANIZE_SCENE_ORDER,
  ORGANIZE_WRONG_PENALTY_MS,
  ORGANIZE_WRONG_POINTS,
  createStateOrganize,
  dispatchOrganize,
  normalizeConfigOrganize,
  organizeBonus,
  organizeRemaining,
  organizeSeedOrder,
  tickOrganize,
  type StateOrganize,
} from '../src/index';

function itemOf(state: StateOrganize, binId: string): string {
  const idx = state.items.findIndex((it, i) => it.bin === binId && state.placed[i] === null);
  return (state.items[idx] as { id: string }).id;
}

function wrongItemOf(state: StateOrganize, binId: string): string {
  const idx = state.items.findIndex((it, i) => it.bin !== binId && state.placed[i] === null);
  return (state.items[idx] as { id: string }).id;
}

describe('@games/kernel-organize — 场景、配置与发牌', () => {
  it('ships three scenes, each with 3 bins and 12 unique original items', () => {
    expect(ORGANIZE_SCENE_ORDER).toEqual(['desk', 'kitchen', 'wardrobe']);
    for (const id of ORGANIZE_SCENE_ORDER) {
      const scene = ORGANIZE_SCENES[id];
      expect(scene.bins.length).toBe(3);
      expect(scene.items.length).toBe(12);
      expect(new Set(scene.items.map((it) => it.id)).size).toBe(12);
      expect(new Set(scene.items.map((it) => it.label)).size).toBe(12);
      for (const bin of scene.bins) {
        expect(scene.items.filter((it) => it.bin === bin.id).length).toBe(4);
      }
      expect(scene.items.every((it) => scene.bins.some((b) => b.id === it.bin))).toBe(true);
    }
  });

  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigOrganize(null)).toEqual({ scene: 'desk', difficulty: 'casual' });
    expect(normalizeConfigOrganize({ scene: 'wardrobe', difficulty: 'challenge' })).toEqual({
      scene: 'wardrobe',
      difficulty: 'challenge',
    });
    expect(normalizeConfigOrganize({ scene: 'garage', difficulty: 'insane' })).toEqual({
      scene: 'desk',
      difficulty: 'casual',
    });
    expect(ORGANIZE_DIFFICULTY_ORDER).toEqual(['casual', 'challenge']);
    expect(ORGANIZE_DIFFICULTIES.casual.seconds).toBe(60);
    expect(ORGANIZE_DIFFICULTIES.challenge.seconds).toBe(45);
  });

  it('deals 9 items / 60s on casual and 12 items / 45s on challenge, evenly per bin', () => {
    const casual = createStateOrganize(11, { scene: 'desk', difficulty: 'casual' });
    expect(casual.items.length).toBe(9);
    expect(casual.totalMs).toBe(60000);
    expect(casual.remainingMs).toBe(60000);
    expect(casual.status).toBe('playing');
    expect(casual.cleared).toBe(false);
    expect(organizeRemaining(casual)).toBe(9);
    for (const bin of casual.bins) expect(casual.items.filter((it) => it.bin === bin.id).length).toBe(3);
    const challenge = createStateOrganize(11, { scene: 'kitchen', difficulty: 'challenge' });
    expect(challenge.items.length).toBe(12);
    expect(challenge.totalMs).toBe(45000);
    for (const bin of challenge.bins) expect(challenge.items.filter((it) => it.bin === bin.id).length).toBe(4);
  });

  it('is deterministic for the same seed and reshuffles for a different seed', () => {
    expect(organizeSeedOrder(123, { scene: 'wardrobe', difficulty: 'challenge' })).toEqual(
      organizeSeedOrder(123, { scene: 'wardrobe', difficulty: 'challenge' }),
    );
    const a = organizeSeedOrder(1, { scene: 'desk', difficulty: 'challenge' }).join(',');
    const b = organizeSeedOrder(2, { scene: 'desk', difficulty: 'challenge' }).join(',');
    expect(a).not.toBe(b);
  });
});

describe('@games/kernel-organize — 选择、归位与计分', () => {
  it('selects an item, toggles it off on a second tap and ignores placed or unknown ids', () => {
    let state = createStateOrganize(7, { scene: 'desk' });
    const id = (state.items[0] as { id: string }).id;
    let step = dispatchOrganize(state, { type: 'select', item: id });
    state = step.state;
    expect(state.selectedId).toBe(id);
    expect(step.events).toEqual([{ type: 'select', item: id }]);
    step = dispatchOrganize(state, { type: 'select', item: id });
    expect(step.state.selectedId).toBe(null);
    expect(step.events).toEqual([{ type: 'select', item: null }]);
    expect(dispatchOrganize(state, { type: 'select', item: 'nope' }).events).toEqual([]);
  });

  it('files a correctly placed item, adds chain bonus every third and clears the shelf', () => {
    let state = createStateOrganize(5, { scene: 'desk', difficulty: 'casual' });
    // Place 3 items into the correct bins one after another: 100, 100, 150.
    for (let i = 0; i < 3; i++) {
      const bin = (state.bins[i % 3] as { id: string }).id;
      const id = itemOf(state, bin);
      state = dispatchOrganize(state, { type: 'select', item: id }).state;
      const step = dispatchOrganize(state, { type: 'place', bin });
      expect(step.events[0]).toMatchObject({ type: 'correct', points: i === 2 ? 150 : 100 });
      state = step.state;
      expect(state.selectedId).toBe(null);
      expect(state.correct).toBe(i + 1);
      expect(state.combo).toBe(i + 1);
      expect(state.bestCombo).toBe(i + 1);
    }
    expect(state.score).toBe(350);
    expect(state.last?.correct).toBe(true);
    expect(organizeBonus(1)).toBe(0);
    expect(organizeBonus(2)).toBe(0);
    expect(organizeBonus(3)).toBe(50);
    expect(organizeBonus(5)).toBe(50);
    expect(organizeBonus(6)).toBe(100);
    expect(organizeBonus(9)).toBe(150);
    expect(organizeBonus(12)).toBe(200);
    expect(organizeBonus(30)).toBe(200);

    // Finish the remaining 6 items → done + cleared once.
    let doneEvents = 0;
    let guard = 0;
    while (state.status === 'playing' && guard < 20) {
      const bin = (state.bins.find((b) => state.items.some((it, i) => it.bin === b.id && state.placed[i] === null)) as { id: string }).id;
      const id = itemOf(state, bin);
      state = dispatchOrganize(state, { type: 'select', item: id }).state;
      const step = dispatchOrganize(state, { type: 'place', bin });
      state = step.state;
      doneEvents += step.events.filter((e) => e.type === 'done').length;
      guard++;
    }
    expect(state.status).toBe('done');
    expect(state.cleared).toBe(true);
    expect(doneEvents).toBe(1);
    expect(state.correct).toBe(9);
    expect(organizeRemaining(state)).toBe(0);
    expect(dispatchOrganize(state, { type: 'select', item: state.items[0]!.id }).events).toEqual([]);
  });

  it('ignores place without a selection or with an unknown bin', () => {
    const state = createStateOrganize(3, { scene: 'kitchen' });
    expect(dispatchOrganize(state, { type: 'place', bin: 'ware' }).events).toEqual([]);
    const id = (state.items[0] as { id: string }).id;
    const selected = dispatchOrganize(state, { type: 'select', item: id }).state;
    const bad = dispatchOrganize(selected, { type: 'place', bin: 'garage' });
    expect(bad.events).toEqual([]);
    expect(bad.state.selectedId).toBe(id);
  });

  it('wrong bin breaks the chain, subtracts points and 3 seconds, and never drops score below zero', () => {
    let state = createStateOrganize(4, { scene: 'wardrobe' });
    const expectedBefore = state.remainingMs;
    const wrongId = wrongItemOf(state, 'top');
    state = dispatchOrganize(state, { type: 'select', item: wrongId }).state;
    let step = dispatchOrganize(state, { type: 'place', bin: 'top' });
    state = step.state;
    expect(step.events[0]).toMatchObject({ type: 'wrong', penaltyMs: 3000, mistakes: 1 });
    expect(state.mistakes).toBe(1);
    expect(state.combo).toBe(0);
    expect(state.score).toBe(0);
    expect(state.remainingMs).toBe(expectedBefore - ORGANIZE_WRONG_PENALTY_MS);
    expect(state.selectedId).toBe(wrongId);
    expect(state.last).toMatchObject({ correct: false, bin: 'top' });
    // Two correct placements (250 total), then a wrong bin drops exactly 20 and resets combo.
    for (let i = 0; i < 2; i++) {
      state = dispatchOrganize(state, { type: 'select', item: state.selectedId as string }).state; // deselect wrong item
      const bin = (state.bins[i] as { id: string }).id;
      const id = itemOf(state, bin);
      state = dispatchOrganize(state, { type: 'select', item: id }).state;
      state = dispatchOrganize(state, { type: 'place', bin }).state;
    }
    expect(state.score).toBe(200);
    expect(state.combo).toBe(2);
    const wrong2 = wrongItemOf(state, 'bottom');
    state = dispatchOrganize(state, { type: 'select', item: wrong2 }).state;
    step = dispatchOrganize(state, { type: 'place', bin: 'bottom' });
    expect(step.state.score).toBe(200 - ORGANIZE_WRONG_POINTS);
    expect(step.state.combo).toBe(0);
    expect(step.state.mistakes).toBe(2);
  });
});

describe('@games/kernel-organize — 计时与超时', () => {
  it('tickOrganize counts down and emits done/timeup when the clock hits zero', () => {
    let state = createStateOrganize(8, { scene: 'kitchen', difficulty: 'challenge' });
    let step = tickOrganize(state, 1000);
    state = step.state;
    expect(step.events).toEqual([]);
    expect(state.remainingMs).toBe(44000);
    expect(state.elapsedMs).toBe(1000);
    expect(tickOrganize(state, -500).state.remainingMs).toBe(44000);
    expect(tickOrganize(state, NaN).state.remainingMs).toBe(44000);
    step = tickOrganize(state, 99999);
    state = step.state;
    expect(state.status).toBe('done');
    expect(state.cleared).toBe(false);
    expect(state.remainingMs).toBe(0);
    expect(step.events[0]).toMatchObject({ type: 'done', cleared: false, remainingMs: 0 });
    expect(tickOrganize(state, 1000).events).toEqual([]);
  });

  it('a wrong-bin penalty can also run the clock out and emit done', () => {
    let state = createStateOrganize(8, { scene: 'desk', difficulty: 'casual' });
    state = tickOrganize(state, 58000).state;
    const wrongId = wrongItemOf(state, 'write');
    state = dispatchOrganize(state, { type: 'select', item: wrongId }).state;
    const step = dispatchOrganize(state, { type: 'place', bin: 'write' });
    expect(step.state.remainingMs).toBe(0);
    expect(step.state.status).toBe('done');
    expect(step.state.cleared).toBe(false);
    expect(step.events.some((e) => e.type === 'done' && e.cleared === false)).toBe(true);
  });
});