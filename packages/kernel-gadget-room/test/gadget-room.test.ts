import { describe, expect, it } from 'vitest';
import {
  GADGET_ROOMS,
  GADGET_ROOM_THEMES,
  createStateGadgetRoom,
  dispatchGadgetRoom,
  gadgetHotspot,
  gadgetRoomDef,
  gadgetRoomItem,
  gadgetRoomScoreSummary,
  normalizeConfigGadgetRoom,
  roomHint,
  type RoomChapter,
  type RoomDef,
  type RoomThemeId,
} from '../src/index';

/** Follow the built-in hint text to solve a room — proves every hint is actionable and every room is solvable. */
function solveByHints(theme: RoomThemeId, startChapter: RoomChapter = 1) {
  let s = createStateGadgetRoom({ theme, chapter: startChapter === 3 ? 'three' : startChapter === 2 ? 'two' : 'one' }, 1);
  let steps = 0;
  while (s.screen === 'exploring' && steps < 80) {
    steps += 1;
    const room = gadgetRoomDef(s.theme, s.chapter);
    const hinted = dispatchGadgetRoom(s, { type: 'hint' });
    const h = hinted.events[0];
    expect(h?.type).toBe('hint');
    if (h?.type !== 'hint') break;
    s = hinted.state;
    if (h.hotspotId) {
      const hs = gadgetHotspot(room, h.hotspotId)!;
      if (hs.requiresItem) {
        if (s.bag.selected !== hs.requiresItem) {
          // The hint should name the required item; select it from the bag.
          const item = gadgetRoomItem(room, hs.requiresItem)!;
          expect(h.text).toContain(item.name);
          s = dispatchGadgetRoom(s, { type: 'bag', itemId: hs.requiresItem }).state;
        }
      }
      const res = dispatchGadgetRoom(s, { type: 'click', hotspotId: h.hotspotId });
      expect(res.events.at(-1)?.type).not.toBe('invalid');
      s = res.state;
    } else {
      // No hotspot is actionable → the hint must point at a recipe and name both ingredients.
      const names = [...h.text.matchAll(/「([^」]+)」/g)].map((m) => m[1]!);
      expect(names.length).toBeGreaterThanOrEqual(2);
      const a = room.items.find((i) => i.name === names[0])!;
      const b = room.items.find((i) => i.name === names[1])!;
      expect(a && b).toBeTruthy();
      if (s.bag.selected !== a.id) s = dispatchGadgetRoom(s, { type: 'bag', itemId: a.id }).state;
      const res = dispatchGadgetRoom(s, { type: 'bag', itemId: b.id });
      expect(res.events[0]?.type).toBe('combine');
      s = res.state;
    }
  }
  expect(s.screen).toBe('chapter-clear');
  return s;
}

describe('kernel-gadget-room content integrity', () => {
  it('exposes 3 themes × 3 chapters = 9 complete rooms with unique ids and valid item references', () => {
    expect(Object.keys(GADGET_ROOM_THEMES)).toEqual(['manor', 'greenhouse', 'station']);
    expect(GADGET_ROOMS).toHaveLength(9);
    const roomIds = new Set<string>();
    for (const room of GADGET_ROOMS) {
      expect(roomIds.has(room.id)).toBe(false);
      roomIds.add(room.id);
      const itemIds = new Set(room.items.map((i) => i.id));
      expect(itemIds.size).toBe(room.items.length);
      expect(room.hotspots.length).toBeGreaterThanOrEqual(4);
      const hsIds = new Set<string>();
      for (const hs of room.hotspots) {
        expect(hsIds.has(hs.id)).toBe(false);
        hsIds.add(hs.id);
        expect(hs.x).toBeGreaterThan(0);
        expect(hs.x).toBeLessThan(100);
        expect(hs.y).toBeGreaterThan(0);
        expect(hs.y).toBeLessThan(100);
        expect(hs.text.length).toBeGreaterThan(6);
        if (hs.gives) expect(itemIds.has(hs.gives)).toBe(true);
        if (hs.requiresItem) expect(itemIds.has(hs.requiresItem)).toBe(true);
      }
      expect(room.hotspots.filter((h) => h.kind === 'door')).toHaveLength(1);
      for (const rc of room.recipes ?? []) {
        expect(itemIds.has(rc.a)).toBe(true);
        expect(itemIds.has(rc.b)).toBe(true);
        expect(itemIds.has(rc.result)).toBe(true);
        expect(rc.a).not.toBe(rc.b);
      }
    }
  });

  it('normalizes config and creates each room with story text and no items', () => {
    expect(normalizeConfigGadgetRoom()).toEqual({ theme: 'manor', chapter: 1 });
    expect(normalizeConfigGadgetRoom({ theme: 'station', chapter: 'three' })).toEqual({ theme: 'station', chapter: 3 });
    expect(normalizeConfigGadgetRoom({ theme: 'x' as never, chapter: 'y' as never })).toEqual({ theme: 'manor', chapter: 1 });
    const s = createStateGadgetRoom({ theme: 'greenhouse', chapter: 'two' }, 5);
    expect(s.roomId).toBe('green-arcade');
    expect(s.screen).toBe('exploring');
    expect(s.bag.items).toEqual({});
    expect(s.done).toEqual([]);
    expect(s.lastText).toBe(gadgetRoomDef('greenhouse', 2).story);
    expect(s.chaptersInRun).toBe(2);
    expect(s.score).toBe(0);
    expect(createStateGadgetRoom({ theme: 'greenhouse', chapter: 'two' }, 9)).toEqual(s);
  });
});

describe('kernel-gadget-room interactions', () => {
  it('walks the manor study chain end-to-end: pickup, use item, clue, door escape', () => {
    let s = createStateGadgetRoom({ theme: 'manor', chapter: 'one' }, 1);
    const pick = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'painting' });
    expect(pick.events[0]).toMatchObject({ type: 'collect', item: { id: 'brass-key' }, hotspotId: 'painting' });
    s = pick.state;
    expect(s.bag.items['brass-key']).toBe(1);
    expect(s.done).toEqual(['painting']);
    // Clicking drawer without selecting the key is a mistake and explains why.
    const noKey = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'drawer' });
    expect(noKey.events).toEqual([{ type: 'invalid', reason: 'need-item' }]);
    expect(noKey.state.mistakes).toBe(1);
    expect(noKey.state.roomMistakes).toBe(1);
    expect(noKey.state.lastText).toContain('锁');
    expect(noKey.state.bag.items['brass-key']).toBe(1);
    s = noKey.state;
    // Select the key, then use it on the drawer.
    const sel = dispatchGadgetRoom(s, { type: 'bag', itemId: 'brass-key' });
    expect(sel.events).toEqual([{ type: 'select', itemId: 'brass-key' }]);
    s = sel.state;
    expect(s.bag.selected).toBe('brass-key');
    const used = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'drawer' });
    expect(used.events[0]).toMatchObject({ type: 'use', item: { id: 'brass-key' }, hotspotId: 'drawer', gained: { id: 'diary-page' } });
    s = used.state;
    expect(s.bag.items['brass-key']).toBeUndefined();
    expect(s.bag.items['diary-page']).toBe(1);
    expect(s.bag.selected).toBeNull();
    expect(s.bag.flags['clock-clue']).toBe(true);
    // Clock is gated by the clue flag; it grants the token.
    const clock = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'clock' });
    expect(clock.events[0]).toMatchObject({ type: 'clue', hotspotId: 'clock', item: { id: 'clock-token' } });
    s = clock.state;
    expect(s.bag.items['clock-token']).toBe(1);
    expect(s.bag.flags['clock-open']).toBe(true);
    // Select token, open door.
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'clock-token' }).state;
    const door = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'door' });
    expect(door.events.at(-1)).toMatchObject({ type: 'escape', roomName: '书房晨光', hasNext: true, chapter: 1 });
    s = door.state;
    expect(s.screen).toBe('chapter-clear');
    expect(s.escaped).toBe(1);
    expect(s.done).toContain('door');
    expect(s.lastGain).toBe(110); // 100 − 1 mistake × 10 + 20 flawless bonus (no hints)
    expect(s.score).toBe(110);
    expect(gadgetRoomScoreSummary(s)).toMatchObject({ score: 110, escaped: 1, chaptersInRun: 3, mistakes: 1, hintsUsed: 0 });
  });

  it('clicking an already-solved hotspot reports done without a mistake or state change to inventory', () => {
    let s = createStateGadgetRoom({ theme: 'manor', chapter: 'one' });
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'painting' }).state;
    const again = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'painting' });
    expect(again.events).toEqual([{ type: 'invalid', reason: 'done' }]);
    expect(again.state.mistakes).toBe(0);
    expect(again.state.done).toEqual(s.done);
    expect(again.state.lastText).toContain('已经调查过');
    expect(dispatchGadgetRoom(s, { type: 'click', hotspotId: 'nope' }).events).toEqual([{ type: 'invalid', reason: 'unknown' }]);
  });

  it('rejects flag-gated hotspots before their clue is found and counts a mistake', () => {
    const s = createStateGadgetRoom({ theme: 'manor', chapter: 'one' });
    // Even if the player somehow holds the token, the clock clue flag is still required for the door.
    const withToken = { ...s, bag: { ...s.bag, items: { 'clock-token': 1 }, selected: 'clock-token' } };
    const res = dispatchGadgetRoom(withToken, { type: 'click', hotspotId: 'door' });
    expect(res.events).toEqual([{ type: 'invalid', reason: 'need-flag' }]);
    expect(res.state.mistakes).toBe(1);
    expect(res.state.bag.selected).toBe('clock-token');
    expect(res.state.done).toEqual([]);
    const wrong = dispatchGadgetRoom(withToken, { type: 'click', hotspotId: 'painting' });
    expect(wrong.events[0]?.type).toBe('collect');
    const s2 = dispatchGadgetRoom(wrong.state, { type: 'bag', itemId: 'brass-key' }).state;
    // Selecting an unrelated item then clicking door consumes nothing and gives wrong-item.
    const wrongItem = dispatchGadgetRoom(s2, { type: 'click', hotspotId: 'clock' });
    expect(wrongItem.events).toEqual([{ type: 'invalid', reason: 'need-flag' }]);
  });

  it('combines two selected ingredients in either order and falls back to selecting when there is no recipe', () => {
    let s = createStateGadgetRoom({ theme: 'manor', chapter: 'two' });
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'vase' }).state; // score-a
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'piano' }).state; // score-b
    expect(s.bag.selected).toBeNull();
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'score-b' }).state;
    expect(s.bag.selected).toBe('score-b');
    const combined = dispatchGadgetRoom(s, { type: 'bag', itemId: 'score-a' }); // reversed order
    expect(combined.events[0]).toMatchObject({ type: 'combine', result: { id: 'full-score' } });
    s = combined.state;
    expect(s.bag.items['score-a']).toBeUndefined();
    expect(s.bag.items['score-b']).toBeUndefined();
    expect(s.bag.items['full-score']).toBe(1);
    expect(s.bag.selected).toBeNull();
    expect(s.bag.flags['score-restored']).toBe(true);
    // Select full-score, use on bell panel → dining key, selection cleared, item kept.
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'full-score' }).state;
    const bell = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'bell-panel' });
    expect(bell.events[0]).toMatchObject({ type: 'use', gained: { id: 'dining-key' } });
    expect(bell.state.bag.items['full-score']).toBe(1);
    expect(bell.state.bag.selected).toBeNull();
    expect(bell.state.bag.items['dining-key']).toBe(1);
    // In a recipe-less room, bag click on a second item just switches selection.
    let g = createStateGadgetRoom({ theme: 'manor', chapter: 'one' });
    g = { ...g, bag: { ...g.bag, items: { a: 1, b: 1 } } };
    g = dispatchGadgetRoom(g, { type: 'bag', itemId: 'a' }).state;
    const noRecipe = dispatchGadgetRoom(g, { type: 'bag', itemId: 'b' });
    expect(noRecipe.events).toEqual([{ type: 'select', itemId: 'b' }]);
    expect(noRecipe.state.bag.selected).toBe('b');
    // Clicking the selected item deselects it; missing items are ignored.
    expect(dispatchGadgetRoom(noRecipe.state, { type: 'bag', itemId: 'b' }).state.bag.selected).toBeNull();
    const missing = dispatchGadgetRoom(noRecipe.state, { type: 'bag', itemId: 'zzz' });
    expect(missing.events).toEqual([{ type: 'invalid', reason: 'missing-item' }]);
    expect(missing.state).toBe(noRecipe.state);
  });

  it('hint action returns actionable text, logs it, counts hints and removes the flawless bonus', () => {
    let s = createStateGadgetRoom({ theme: 'manor', chapter: 'one' });
    const first = dispatchGadgetRoom(s, { type: 'hint' });
    expect(first.events[0]).toMatchObject({ type: 'hint', hotspotId: 'painting' });
    expect(first.state.hintsUsed).toBe(1);
    expect(first.state.roomHints).toBe(1);
    s = dispatchGadgetRoom(first.state, { type: 'click', hotspotId: 'painting' }).state;
    const second = dispatchGadgetRoom(s, { type: 'hint' });
    expect(second.events[0]).toMatchObject({ type: 'hint', hotspotId: 'drawer' });
    expect(second.state.lastText).toContain('铜钥匙');
    // Solving with hints yields room score 100 (100 − 0 mistakes + 0 flawless bonus).
    s = second.state;
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'brass-key' }).state;
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'drawer' }).state;
    const clockHint = dispatchGadgetRoom(s, { type: 'hint' });
    expect(clockHint.events[0]).toMatchObject({ hotspotId: 'clock' });
    s = dispatchGadgetRoom(clockHint.state, { type: 'click', hotspotId: 'clock' }).state;
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'clock-token' }).state;
    const door = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'door' });
    expect(door.state.lastGain).toBe(100);
    expect(roomHint(door.state).text).toContain('下一间');
  });

  it('advances through chapters, resets inventory per room, and finishes in done after chapter 3', () => {
    let s = createStateGadgetRoom({ theme: 'manor', chapter: 'one' });
    // Chapter 1 quick solve
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'painting' }).state;
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'brass-key' }).state;
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'drawer' }).state;
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'clock' }).state;
    s = dispatchGadgetRoom(s, { type: 'bag', itemId: 'clock-token' }).state;
    s = dispatchGadgetRoom(s, { type: 'click', hotspotId: 'door' }).state;
    expect(s.screen).toBe('chapter-clear');
    expect(s.lastGain).toBe(120);
    const next = dispatchGadgetRoom(s, { type: 'advance' });
    expect(next.events[0]).toEqual({ type: 'chapter-start', chapter: 2, roomId: 'manor-dining', name: '餐厅晚宴' });
    s = next.state;
    expect(s.chapter).toBe(2);
    expect(s.screen).toBe('exploring');
    expect(s.done).toEqual([]);
    expect(s.bag.items).toEqual({});
    expect(s.roomMistakes).toBe(0);
    expect(s.score).toBe(120);
    // Clicking advance while exploring is rejected.
    expect(dispatchGadgetRoom(s, { type: 'advance' }).events).toEqual([{ type: 'invalid', reason: 'no-advance' }]);
    // Jump to chapter 3 via config and finish.
    let last = createStateGadgetRoom({ theme: 'manor', chapter: 'three' });
    last = dispatchGadgetRoom(last, { type: 'click', hotspotId: 'trunk' }).state;
    last = dispatchGadgetRoom(last, { type: 'click', hotspotId: 'shelf' }).state;
    last = dispatchGadgetRoom(last, { type: 'bag', itemId: 'lens' }).state;
    last = dispatchGadgetRoom(last, { type: 'bag', itemId: 'compass-body' }).state;
    last = dispatchGadgetRoom(last, { type: 'bag', itemId: 'star-compass' }).state;
    last = dispatchGadgetRoom(last, { type: 'click', hotspotId: 'skylight-crank' }).state;
    last = dispatchGadgetRoom(last, { type: 'bag', itemId: 'attic-key' }).state;
    const door = dispatchGadgetRoom(last, { type: 'click', hotspotId: 'ladder-hatch' });
    expect(door.events.at(-1)).toMatchObject({ type: 'escape', hasNext: false, chapter: 3 });
    last = door.state;
    expect(last.screen).toBe('chapter-clear');
    const done = dispatchGadgetRoom(last, { type: 'advance' });
    expect(done.events).toEqual([{ type: 'done' }]);
    expect(done.state.screen).toBe('done');
    expect(done.state.chaptersInRun).toBe(1);
    expect(done.state.escaped).toBe(1);
    expect(dispatchGadgetRoom(done.state, { type: 'click', hotspotId: 'trunk' }).events).toEqual([{ type: 'invalid', reason: 'not-exploring' }]);
    expect(dispatchGadgetRoom(done.state, { type: 'hint' }).events[0]).toMatchObject({ type: 'hint', hotspotId: null });
  });
});

describe('kernel-gadget-room solvability across all 9 rooms', () => {
  for (const room of GADGET_ROOMS) {
    it(`hint-driven solver escapes ${room.theme} · ${room.name}`, () => {
      const s = solveByHints(room.theme, room.chapter);
      expect(s.roomId).toBe(room.id);
      expect(s.escaped).toBe(1);
      expect(s.score).toBeGreaterThanOrEqual(60);
      expect(s.done.some((id) => gadgetHotspot(room as RoomDef, id)?.kind === 'door')).toBe(true);
    });
  }
});