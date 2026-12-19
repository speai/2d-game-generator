import { describe, expect, it } from 'vitest';
import {
  DIR_VECTORS,
  BOXPUSH_PACKS,
  BOXPUSH_PACK_IDS,
  kernelBoxPush,
  normalizeConfigBoxPush,
  parseBoxPushLevel,
} from '../src';
import type { BoxPushDir, StateBoxPush } from '../src';

const DIRS: BoxPushDir[] = ['up', 'down', 'left', 'right'];

function move(state: StateBoxPush, dir: BoxPushDir): StateBoxPush {
  return kernelBoxPush.dispatch(state, { type: 'move', dir }).state;
}

/** Breadth-first solver used only by tests: proves every shipped level is beatable. */
function solve(initial: StateBoxPush, maxVisited = 400_000): number | null {
  const keyOf = (s: StateBoxPush): string => `${s.boxes.join('')}|${s.player}`;
  const seen = new Set<string>([keyOf(initial)]);
  let frontier: StateBoxPush[] = [initial];
  let depth = 0;
  while (frontier.length > 0 && seen.size < maxVisited) {
    const next: StateBoxPush[] = [];
    for (const state of frontier) {
      for (const dir of DIRS) {
        const res = kernelBoxPush.dispatch(state, { type: 'move', dir });
        const s = res.state;
        if (s === state) continue;
        if (s.status === 'won') return depth + 1;
        const k = keyOf(s);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push(s);
      }
    }
    frontier = next;
    depth++;
  }
  return null;
}

describe('kernel-box-push: parsing & config', () => {
  it('parses walls, goals, boxes and the player from ASCII rows', () => {
    const p = parseBoxPushLevel({ rows: ['#####', '#@*.#', '# $ #', '#####'] });
    expect(p.width).toBe(5);
    expect(p.height).toBe(4);
    expect(p.player).toBe(6);
    expect(p.boxes.filter(Boolean).length).toBe(2);
    expect(p.goals.filter(Boolean).length).toBe(2);
    expect(p.walls[0]).toBe(1);
  });

  it('rejects a level without a player', () => {
    expect(() => parseBoxPushLevel({ rows: ['###', '#.#', '###'] })).toThrow();
  });

  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigBoxPush(undefined)).toEqual({ pack: 'starter', undo: true });
    expect(normalizeConfigBoxPush({ pack: 'expert', undo: false })).toEqual({ pack: 'expert', undo: false });
    expect(normalizeConfigBoxPush({ pack: 'nope' as never })).toEqual({ pack: 'starter', undo: true });
  });

  it('creates the initial state on the first level of the chosen pack', () => {
    const s = kernelBoxPush.createInitialState(1, { pack: 'classic' });
    expect(s.levelIndex).toBe(0);
    expect(s.levelCount).toBe(BOXPUSH_PACKS.classic.levels.length);
    expect(s.levelId).toBe('classic-1');
    expect(s.status).toBe('playing');
    expect(s.moves).toBe(0);
  });
});

describe('kernel-box-push: rules', () => {
  it('moves the player and counts a plain move', () => {
    const s0 = kernelBoxPush.createInitialState(1);
    const res = kernelBoxPush.dispatch(s0, { type: 'move', dir: 'down' });
    expect(res.events).toEqual([{ type: 'move', pushed: false }]);
    expect(res.state.player).toBe(s0.player + s0.width);
    expect(res.state.moves).toBe(1);
    expect(res.state.pushes).toBe(0);
  });

  it('pushes a box into an empty cell and counts a push', () => {
    const s0 = kernelBoxPush.createInitialState(1);
    // Starter level 1: player faces the box, one push right wins.
    const res = kernelBoxPush.dispatch(s0, { type: 'move', dir: 'right' });
    expect(res.state.pushes).toBe(1);
    expect(res.state.moves).toBe(1);
    expect(res.state.boxes[s0.player + 2]).toBe(1);
    expect(res.state.status).toBe('won');
    expect(res.events).toContainEqual({ type: 'win', levelIndex: 0, moves: 1, pushes: 1 });
  });

  it('is blocked by walls and by the board edge without consuming a move', () => {
    const s0 = kernelBoxPush.createInitialState(1);
    const free = move(s0, 'up'); // row 1 is open floor
    expect(free.moves).toBe(1);
    const wall = kernelBoxPush.dispatch(free, { type: 'move', dir: 'up' }); // row 0 is the wall
    expect(wall.events).toEqual([{ type: 'blocked' }]);
    expect(wall.state).toBe(free);
  });

  it('cannot push two boxes at once', () => {
    const raw = { rows: ['#######', '#@$$ .#', '#     #', '#######'] };
    const parsed = parseBoxPushLevel(raw);
    const s0: StateBoxPush = {
      pack: 'starter',
      levelIndex: 0,
      levelCount: 1,
      levelId: 't',
      levelName: 't',
      width: parsed.width,
      height: parsed.height,
      walls: parsed.walls,
      goals: parsed.goals,
      boxes: parsed.boxes,
      player: parsed.player,
      moves: 0,
      pushes: 0,
      history: [],
      status: 'playing',
      canUndo: true,
    };
    const res = kernelBoxPush.dispatch(s0, { type: 'move', dir: 'right' });
    expect(res.events).toEqual([{ type: 'blocked' }]);
    expect(res.state).toBe(s0);
  });

  it('undo restores the player, box and counters (plain move then push)', () => {
    // Starter level 5: player (3,3), box (2,5), goal (2,3). Right ×2 then up pushes the box (not winning).
    const s0 = kernelBoxPush.loadLevel('starter', 4);
    const s1 = move(s0, 'right');
    const s2 = move(s1, 'right');
    expect(s2.pushes).toBe(0);
    const s3 = move(s2, 'up');
    expect(s3.pushes).toBe(1);
    expect(s3.moves).toBe(3);
    expect(s3.status).toBe('playing');

    const u1 = kernelBoxPush.dispatch(s3, { type: 'undo' });
    expect(u1.events).toEqual([{ type: 'undo' }]);
    expect(u1.state.player).toBe(s2.player);
    expect(u1.state.boxes).toEqual(s0.boxes);
    expect(u1.state.moves).toBe(2);
    expect(u1.state.pushes).toBe(0);

    const u2 = kernelBoxPush.dispatch(u1.state, { type: 'undo' });
    const u3 = kernelBoxPush.dispatch(u2.state, { type: 'undo' });
    expect(u3.state.player).toBe(s0.player);
    expect(u3.state.moves).toBe(0);
    expect(kernelBoxPush.dispatch(u3.state, { type: 'undo' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('rejects undo when nothing was moved or undo is disabled', () => {
    const s0 = kernelBoxPush.createInitialState(1);
    expect(kernelBoxPush.dispatch(s0, { type: 'undo' }).events).toEqual([{ type: 'invalid' }]);
    const locked = kernelBoxPush.createInitialState(1, { undo: false });
    const moved = kernelBoxPush.loadLevel('starter', 0);
    const state = { ...moved, canUndo: false };
    const after = move(state, 'down');
    expect(kernelBoxPush.dispatch(after, { type: 'undo' }).events).toEqual([{ type: 'invalid' }]);
    expect(locked.canUndo).toBe(false);
  });

  it('restart resets the level without changing the pack config', () => {
    const s0 = kernelBoxPush.loadLevel('classic', 0);
    const moved = move(move(s0, 'left'), 'left');
    const res = kernelBoxPush.dispatch(moved, { type: 'restart' });
    expect(res.events).toEqual([{ type: 'restart' }]);
    expect(res.state.player).toBe(s0.player);
    expect(res.state.moves).toBe(0);
    expect(res.state.history).toEqual([]);
    expect(res.state.levelId).toBe('classic-1');
  });

  it('ignores moves after winning', () => {
    const s0 = kernelBoxPush.createInitialState(1);
    const won = move(s0, 'right');
    expect(won.status).toBe('won');
    const res = kernelBoxPush.dispatch(won, { type: 'move', dir: 'down' });
    expect(res.events).toEqual([{ type: 'invalid' }]);
    expect(res.state).toBe(won);
  });

  it('wraps level indexes and reports level metadata', () => {
    const pack = BOXPUSH_PACKS.starter;
    const wrapped = kernelBoxPush.loadLevel('starter', pack.levels.length);
    expect(wrapped.levelIndex).toBe(0);
    const last = kernelBoxPush.loadLevel('starter', pack.levels.length - 1);
    expect(last.levelId).toBe(pack.levels[pack.levels.length - 1]?.id);
  });

  it('state is JSON-serialisable and round-trips', () => {
    const s = move(kernelBoxPush.createInitialState(1), 'down');
    const copy = JSON.parse(JSON.stringify(s)) as StateBoxPush;
    expect(copy).toEqual(s);
  });
});

describe('kernel-box-push: shipped level packs', () => {
  it('every pack has unique level ids and a consistent grid', () => {
    for (const id of BOXPUSH_PACK_IDS) {
      const pack = BOXPUSH_PACKS[id];
      expect(pack.levels.length).toBeGreaterThanOrEqual(6);
      const ids = new Set(pack.levels.map((l) => l.id));
      expect(ids.size).toBe(pack.levels.length);
      for (const lvl of pack.levels) {
        const parsed = parseBoxPushLevel(lvl.data);
        const boxes = parsed.boxes.filter(Boolean).length;
        const goals = parsed.goals.filter(Boolean).length;
        expect(boxes).toBeGreaterThan(0);
        expect(boxes).toBe(goals);
      }
    }
  });

  it('ships at least 20 levels across three packs', () => {
    const total = BOXPUSH_PACK_IDS.reduce((n, id) => n + BOXPUSH_PACKS[id].levels.length, 0);
    expect(total).toBeGreaterThanOrEqual(20);
  });

  it('every shipped level is solvable (BFS proof)', () => {
    for (const id of BOXPUSH_PACK_IDS) {
      for (const lvl of BOXPUSH_PACKS[id].levels) {
        const parsed = parseBoxPushLevel(lvl.data);
        const start: StateBoxPush = {
          pack: id,
          levelIndex: 0,
          levelCount: 1,
          levelId: lvl.id,
          levelName: lvl.name,
          width: parsed.width,
          height: parsed.height,
          walls: parsed.walls,
          goals: parsed.goals,
          boxes: parsed.boxes,
          player: parsed.player,
          moves: 0,
          pushes: 0,
          history: [],
          status: 'playing',
          canUndo: true,
        };
        const shortest = solve(start);
        expect(shortest, `level ${lvl.id} should be solvable`).not.toBeNull();
      }
    }
  });

  it('direction vectors are unit steps', () => {
    expect(DIRS.map((d) => DIR_VECTORS[d])).toEqual([
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]);
  });
});