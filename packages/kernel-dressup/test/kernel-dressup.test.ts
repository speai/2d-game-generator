import { describe, expect, it } from 'vitest';
import {
  DRESS_DIFFICULTIES,
  DRESS_SCENES,
  DRESS_SLOT_LABELS,
  DRESS_SLOT_ORDER,
  DRESS_TAG_LABELS,
  createStateDressup,
  dispatchDressup,
  dressCurrentOccasion,
  dressOptions,
  dressReady,
  dressSelectedItems,
  normalizeConfigDressup,
  tickDressup,
  type DressEvent,
  type DressOccasionDef,
  type DressSlot,
  type StateDressup,
} from '../src/index';

function matchedCount(need: readonly string[], tags: readonly string[]): number {
  return need.filter((tag) => tags.includes(tag)).length;
}

function exactItem(occ: DressOccasionDef, slot: DressSlot) {
  const item = occ.items[slot].find((it) => matchedCount(occ.need[slot], it.tags) === occ.need[slot].length);
  if (!item) throw new Error(`no exact item for ${occ.id}.${slot}`);
  return item;
}

function altItem(occ: DressOccasionDef, slot: DressSlot) {
  const item = occ.items[slot].find((it) => matchedCount(occ.need[slot], it.tags) < occ.need[slot].length);
  if (!item) throw new Error(`no alternate item for ${occ.id}.${slot}`);
  return item;
}

function chooseExact(state: StateDressup): StateDressup {
  let cur = state;
  const occ = dressCurrentOccasion(cur);
  for (const slot of DRESS_SLOT_ORDER) {
    cur = dispatchDressup(cur, { type: 'choose', slot, item: exactItem(occ, slot).id }).state;
  }
  return cur;
}

describe('kernel-dressup wardrobes and config', () => {
  it('normalizes unknown config to city / normal', () => {
    expect(normalizeConfigDressup(null)).toEqual({ scene: 'city', difficulty: 'normal' });
    expect(normalizeConfigDressup({ scene: 'holiday', difficulty: 'easy' })).toEqual({ scene: 'holiday', difficulty: 'easy' });
    expect(normalizeConfigDressup({ scene: 'space', difficulty: 'ultra' })).toEqual({ scene: 'city', difficulty: 'normal' });
  });

  it('defines three wardrobes with three valid occasions and exactly one exact match per slot', () => {
    expect(Object.keys(DRESS_SLOT_LABELS)).toEqual(['top', 'bottom', 'shoes']);
    for (const scene of Object.values(DRESS_SCENES)) {
      expect(scene.occasions).toHaveLength(3);
      for (const occ of scene.occasions) {
        expect(occ.name.length).toBeGreaterThan(0);
        expect(occ.brief.length).toBeGreaterThan(0);
        const seenIds = new Set<string>();
        for (const slot of DRESS_SLOT_ORDER) {
          const need = occ.need[slot];
          expect(need).toHaveLength(2);
          expect(new Set(need).size).toBe(2);
          for (const tag of need) expect(DRESS_TAG_LABELS[tag], `unknown tag ${tag}`).toBeTruthy();
          const items = occ.items[slot];
          expect(items).toHaveLength(2);
          for (const it of items) {
            expect(it.slot).toBe(slot);
            expect(it.label.length).toBeGreaterThan(0);
            expect(it.color).toMatch(/^#[0-9a-f]{6}$/i);
            expect(it.tags).toHaveLength(2);
            expect(seenIds.has(it.id)).toBe(false);
            seenIds.add(it.id);
          }
          const exacts = items.filter((it) => matchedCount(need, it.tags) === 2);
          const partials = items.filter((it) => matchedCount(need, it.tags) === 1);
          expect(exacts).toHaveLength(1);
          expect(partials).toHaveLength(1);
        }
      }
    }
  });

  it('expands occasions per difficulty and repeats the first occasion on the fourth round', () => {
    const easy = createStateDressup(1, { scene: 'city', difficulty: 'easy' });
    expect(easy.occasions.map((o) => o.id)).toEqual(['city-commute', 'city-coffee', 'city-gym']);
    expect(easy.remainingMs).toBe(DRESS_DIFFICULTIES.easy.seconds * 1000);

    const normal = createStateDressup(1, { scene: 'city', difficulty: 'normal' });
    expect(normal.occasions).toHaveLength(4);
    expect(normal.occasions[3]?.id).toBe('city-commute');

    const hard = createStateDressup(1, { scene: 'holiday', difficulty: 'hard' });
    expect(hard.occasions).toHaveLength(5);
    expect(hard.occasions[4]?.id).toBe(hard.occasions[1]?.id);
    expect(dressReady(hard)).toBe(false);
  });

  it('swaps candidate display order deterministically by scene and occasion index', () => {
    const city = createStateDressup(1, { scene: 'city', difficulty: 'normal' });
    expect(dressOptions(city).top.map((it) => it.id)).toEqual(['city-commute-top-a', 'city-commute-top-b']);
    const campus = createStateDressup(1, { scene: 'campus', difficulty: 'normal' });
    expect(dressOptions(campus).top.map((it) => it.id)).toEqual(['campus-class-top-b', 'campus-class-top-a']);
    const progressed = dispatchDressup(chooseExact(city), { type: 'confirm' }).state;
    expect(dressOptions(progressed).top.map((it) => it.id)).toEqual(['city-coffee-top-b', 'city-coffee-top-a']);
    // Returned options are copies: mutating them does not touch state.
    const opts = dressOptions(progressed);
    (opts.top[0]?.tags as string[] | undefined)?.push('mutated');
    expect(dressOptions(progressed).top[0]?.tags).toHaveLength(2);
  });
});

describe('kernel-dressup choosing and incomplete confirmations', () => {
  it('selects, replaces and ignores duplicate or foreign garments', () => {
    const s0 = createStateDressup(1, { scene: 'city', difficulty: 'normal' });
    const occ = dressCurrentOccasion(s0);
    const topA = occ.items.top[0]?.id as string;
    const topB = occ.items.top[1]?.id as string;
    const a = dispatchDressup(s0, { type: 'choose', slot: 'top', item: topA });
    expect(a.events).toEqual([{ type: 'choose', slot: 'top', item: topA, selectedCount: 1 }]);
    expect(a.state.selected).toEqual({ top: topA, bottom: null, shoes: null });
    expect(dressReady(a.state)).toBe(false);
    const same = dispatchDressup(a.state, { type: 'choose', slot: 'top', item: topA });
    expect(same.events).toHaveLength(0);
    const replace = dispatchDressup(a.state, { type: 'choose', slot: 'top', item: topB });
    expect(replace.state.selected.top).toBe(topB);
    expect(replace.state.selected.top).not.toBe(topA);
    // Another slot's garment id is rejected for top, and bogus ids do nothing.
    const foreign = dispatchDressup(a.state, { type: 'choose', slot: 'top', item: occ.items.bottom[0]?.id as string });
    expect(foreign.events).toHaveLength(0);
    expect(foreign.state.selected.top).toBe(topA);
    const bogus = dispatchDressup(a.state, { type: 'choose', slot: 'shoes', item: 'ghost' });
    expect(bogus.events).toHaveLength(0);
    expect(bogus.state.selected.shoes).toBeNull();
    expect(dressSelectedItems(a.state).top?.id).toBe(topA);
    expect(dressSelectedItems(a.state).bottom).toBeUndefined();
  });

  it('refuses to confirm until all three slots are chosen', () => {
    const s0 = createStateDressup(1, { scene: 'city', difficulty: 'normal' });
    const occ = dressCurrentOccasion(s0);
    const top = occ.items.top[0]?.id as string;
    const picked = dispatchDressup(s0, { type: 'choose', slot: 'top', item: top }).state;
    const res = dispatchDressup(picked, { type: 'confirm' });
    expect(res.events).toEqual([{ type: 'incomplete', missing: ['bottom', 'shoes'] }]);
    expect(res.state.completed).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.state.selected.top).toBe(top);
    expect(res.state.status).toBe('playing');
    const empty = dispatchDressup(s0, { type: 'confirm' });
    expect(empty.events).toEqual([{ type: 'incomplete', missing: ['top', 'bottom', 'shoes'] }]);
  });
});

describe('kernel-dressup scoring', () => {
  it('scores a perfect outfit 300 and grows the streak bonus on the next one', () => {
    let s = createStateDressup(1, { scene: 'city', difficulty: 'normal' });
    s = chooseExact(s);
    expect(dressReady(s)).toBe(true);
    const res = dispatchDressup(s, { type: 'confirm' });
    expect(res.events[0]).toMatchObject({
      type: 'confirm',
      occasion: 'city-commute',
      occasionName: '都市通勤',
      perfect: true,
      base: 300,
      bonus: 0,
      points: 300,
      matched: 6,
      combo: 1,
      score: 300,
      completed: 1,
      remainingOrders: 3,
    });
    expect(res.state.orderIndex).toBe(1);
    expect(res.state.selected).toEqual({ top: null, bottom: null, shoes: null });
    expect(res.state.last).toEqual({
      occasion: 'city-commute',
      occasionName: '都市通勤',
      perfect: true,
      base: 300,
      bonus: 0,
      points: 300,
      matched: 6,
      combo: 1,
    });
    expect(res.state.perfects).toBe(1);
    expect(res.state.mistakes).toBe(0);

    const second = dispatchDressup(chooseExact(res.state), { type: 'confirm' });
    expect(second.events[0]).toMatchObject({ occasion: 'city-coffee', perfect: true, points: 320, bonus: 20, combo: 2 });
    expect(second.state.score).toBe(620);
  });

  it('a partial outfit scores per matched tag and breaks the streak', () => {
    let s = createStateDressup(1, { scene: 'city', difficulty: 'easy' });
    s = dispatchDressup(chooseExact(s), { type: 'confirm' }).state; // 300, combo 1
    s = dispatchDressup(chooseExact(s), { type: 'confirm' }).state; // 320, combo 2, total 620
    const occ = dressCurrentOccasion(s);
    s = dispatchDressup(s, { type: 'choose', slot: 'top', item: altItem(occ, 'top').id }).state;
    s = dispatchDressup(s, { type: 'choose', slot: 'bottom', item: exactItem(occ, 'bottom').id }).state;
    s = dispatchDressup(s, { type: 'choose', slot: 'shoes', item: exactItem(occ, 'shoes').id }).state;
    const res = dispatchDressup(s, { type: 'confirm' });
    expect(res.events[0]).toMatchObject({
      type: 'confirm',
      occasion: 'city-gym',
      perfect: false,
      base: 270,
      bonus: 0,
      points: 270,
      matched: 5,
      combo: 0,
      score: 890,
      completed: 3,
      remainingOrders: 0,
    });
    expect(res.state.combo).toBe(0);
    expect(res.state.perfects).toBe(2);
    expect(res.state.mistakes).toBe(1);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(true);
    expect(res.events.map((e) => e.type)).toEqual(['confirm', 'done']);
    expect(res.events[1]).toMatchObject({ type: 'done', cleared: true, score: 890, completed: 3, totalOrders: 3 });
  });

  it('clears a normal four-order run with 1320 points', () => {
    let s = createStateDressup(4, { scene: 'city', difficulty: 'normal' });
    const confirms: DressEvent[] = [];
    for (let i = 0; i < 4; i++) {
      s = chooseExact(s);
      if (i === 3) expect(dressCurrentOccasion(s).id).toBe('city-commute');
      const res = dispatchDressup(s, { type: 'confirm' });
      confirms.push(...res.events);
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.completed).toBe(4);
    expect(s.score).toBe(1320);
    expect(s.bestCombo).toBe(4);
    expect(s.mistakes).toBe(0);
    expect(confirms.filter((e) => e.type === 'confirm').map((e) => e.points)).toEqual([300, 320, 340, 360]);
    expect(confirms.filter((e) => e.type === 'done')).toHaveLength(1);
    // Done runs ignore further input.
    expect(dispatchDressup(s, { type: 'confirm' }).events).toHaveLength(0);
    expect(dispatchDressup(s, { type: 'choose', slot: 'top', item: 'city-commute-top-a' }).events).toHaveLength(0);
    expect(tickDressup(s, 100).events).toHaveLength(0);
  });
});

describe('kernel-dressup timeout and guards', () => {
  it('times out as not cleared', () => {
    const s0 = createStateDressup(4, { scene: 'holiday', difficulty: 'hard' });
    const res = tickDressup(s0, 999_999);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
    expect(res.events).toEqual([
      {
        type: 'done',
        cleared: false,
        score: 0,
        completed: 0,
        totalOrders: 5,
        mistakes: 0,
        bestCombo: 0,
        elapsedMs: 999_999,
        remainingMs: 0,
      },
    ]);
  });

  it('ignores zero, negative and non-finite deltas', () => {
    const s0 = createStateDressup(4, { scene: 'holiday', difficulty: 'normal' });
    expect(tickDressup(s0, 0)).toEqual({ state: s0, events: [] });
    expect(tickDressup(s0, -50)).toEqual({ state: s0, events: [] });
    expect(tickDressup(s0, Number.NaN)).toEqual({ state: s0, events: [] });
    const ticked = tickDressup(s0, 500);
    expect(ticked.state.remainingMs).toBe(s0.remainingMs - 500);
    expect(ticked.state.elapsedMs).toBe(500);
  });
});