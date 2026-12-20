import { describe, expect, it } from 'vitest';
import {
  LOOP_PUZZLE_COUNTS,
  countLoopSolutions,
  createStateLoop,
  dispatchLoop,
  loopCandidates,
  loopDegree,
  loopEdgesCross,
  loopLinkedCount,
  loopPuzzlesFor,
  loopStateFromPuzzle,
  normalizeConfigLoop,
  type LoopConfig,
  type LoopPuzzle,
  type StateLoop,
} from '../src/index';

const CONFIGS: LoopConfig[] = [
  { size: 6, difficulty: 'easy' },
  { size: 6, difficulty: 'normal' },
  { size: 6, difficulty: 'hard' },
  { size: 7, difficulty: 'easy' },
  { size: 7, difficulty: 'normal' },
  { size: 7, difficulty: 'hard' },
];

function solutionState(puzzle: LoopPuzzle): StateLoop {
  const s = loopStateFromPuzzle(puzzle);
  const edges = s.edges.map((e) => ({ ...e, count: e.solution }));
  return { ...s, edges };
}

function solveWithHints(state: StateLoop): { state: StateLoop; clicks: number } {
  let s = state;
  let clicks = 0;
  while (s.status === 'playing' && clicks < 50) {
    s = dispatchLoop(s, { type: 'hint' }).state;
    clicks++;
  }
  return { state: s, clicks };
}

describe('kernel-loop puzzle bank', () => {
  it('normalizes size and difficulty', () => {
    expect(normalizeConfigLoop()).toEqual({ size: 6, difficulty: 'normal' });
    expect(normalizeConfigLoop({ size: 7, difficulty: 'hard' })).toEqual({ size: 7, difficulty: 'hard' });
    expect(normalizeConfigLoop({ size: '7', difficulty: 'easy' })).toEqual({ size: 7, difficulty: 'easy' });
    expect(normalizeConfigLoop({ size: 9, difficulty: 'insane' })).toEqual({ size: 6, difficulty: 'normal' });
  });

  it('ships 2 puzzles per config and every puzzle has a valid connected non-crossing solution', () => {
    for (const cfg of CONFIGS) {
      const key = `${cfg.size}:${cfg.difficulty}`;
      const puzzles = loopPuzzlesFor(cfg.size, cfg.difficulty);
      expect(LOOP_PUZZLE_COUNTS[key]).toBe(2);
      expect(puzzles).toHaveLength(2);
      for (const p of puzzles) {
        const s = solutionState(p);
        for (const e of s.edges) {
          if (e.solution > 0) expect(p.bridges.some(([a, b]) => (a === e.a && b === e.b) || (a === e.b && b === e.a))).toBe(true);
        }
        // 每座岛桥数等于数字
        for (let i = 0; i < s.islands.length; i++) expect(loopDegree(s, i)).toBe(s.islands[i].need);
        // 所有岛连通
        expect(loopLinkedCount(s)).toBe(s.islands.length);
        // 任意两座正桥不相交
        const active = s.edges.filter((e) => e.count > 0);
        for (let i = 0; i < active.length; i++) {
          for (let j = i + 1; j < active.length; j++) {
            expect(loopEdgesCross(s.islands, active[i], active[j])).toBe(false);
          }
        }
        // 唯一解
        expect(countLoopSolutions(p, 2)).toBe(1);
      }
    }
  });

  it('creates deterministic state and rotates puzzles through seed/new', () => {
    const a = createStateLoop(2, { size: 6, difficulty: 'easy' });
    const b = createStateLoop(2, { size: 6, difficulty: 'easy' });
    expect(a.islands).toEqual(b.islands);
    expect(a.edges).toEqual(b.edges);
    expect(a.puzzleIndex).toBe(0);
    expect(a.islandsCount).toBe(6);
    expect(a.bridgesPlaced).toBe(0);
    expect(a.remaining).toBeGreaterThan(0);
    expect(a.bridgesTotal).toBe(a.remaining);
    expect(a.status).toBe('playing');
    const next = dispatchLoop(a, { type: 'new' });
    expect(next.events).toEqual(['new']);
    expect(next.state.puzzleIndex).toBe(1);
    expect(next.state.seed).toBe(3);
    expect(LOOP_PUZZLE_COUNTS).toMatchObject({ '6:easy': 2, '7:hard': 2 });
  });
});

describe('kernel-loop bridge interactions', () => {
  it('selects, deselects, moves selection to non-aligned island and rejects bad indexes', () => {
    const s0 = createStateLoop(19, { size: 7, difficulty: 'hard' });
    let r = dispatchLoop(s0, { type: 'select', island: 0 });
    expect(r.events).toEqual(['select']);
    expect(r.state.selected).toBe(0);
    r = dispatchLoop(r.state, { type: 'select', island: 0 });
    expect(r.events).toEqual(['deselect']);
    expect(r.state.selected).toBeNull();
    expect(dispatchLoop(s0, { type: 'select', island: 99 }).events).toEqual(['blocked']);
    // 找一对没有对齐关系的岛
    const a = s0.islands[0];
    const nonAligned = s0.islands.findIndex((b, j) => j !== 0 && b.r !== a.r && b.c !== a.c && !loopCandidates(s0, 0).includes(j));
    if (nonAligned >= 0) {
      const moved = dispatchLoop(dispatchLoop(s0, { type: 'select', island: 0 }).state, { type: 'select', island: nonAligned });
      expect(moved.state.selected).toBe(nonAligned);
    }
  });

  it('cycles one pair 0 → 1 → 2 → 0 and tracks remaining/satisfied', () => {
    const puzzle: LoopPuzzle = {
      size: 6,
      islands: [[0, 0, 2], [0, 2, 2]],
      bridges: [[0, 1, 2]],
    };
    let s = loopStateFromPuzzle(puzzle);
    expect(s.edges).toHaveLength(1);
    s = dispatchLoop(s, { type: 'select', island: 0 }).state;
    let r = dispatchLoop(s, { type: 'select', island: 1 });
    expect(r.events).toEqual(['bridge']);
    expect(r.state.edges[0].count).toBe(1);
    expect(r.state.remaining).toBe(1);
    expect(r.state.satisfied).toBe(0);
    s = dispatchLoop(r.state, { type: 'select', island: 0 }).state;
    r = dispatchLoop(s, { type: 'select', island: 1 });
    expect(r.events).toEqual(['double', 'win']);
    expect(r.state.edges[0].count).toBe(2);
    expect(r.state.remaining).toBe(0);
    expect(r.state.satisfied).toBe(2);
    expect(r.state.lastEvent).toBe('win');
    expect(r.state.status).toBe('done');
    expect(r.state.score).toBe(1000);
    // 清除桥需在非完成态；构造一个 3 岛盘面测试 2 → 0 回环
    const p3: LoopPuzzle = { size: 6, islands: [[0, 0, 2], [0, 2, 2], [2, 0, 1]], bridges: [[0, 1, 2]] };
    let t = loopStateFromPuzzle(p3);
    t = dispatchLoop(dispatchLoop(t, { type: 'select', island: 0 }).state, { type: 'select', island: 1 }).state;
    t = dispatchLoop(dispatchLoop(t, { type: 'select', island: 0 }).state, { type: 'select', island: 1 }).state;
    expect(t.edges.find((e) => e.a === 0 && e.b === 1)?.count).toBe(2);
    t = dispatchLoop(dispatchLoop(t, { type: 'select', island: 0 }).state, { type: 'select', island: 1 }).state;
    expect(t.edges.find((e) => e.a === 0 && e.b === 1)?.count).toBe(0);
    expect(t.lastEvent).toBe('remove');
  });

  it('blocks bridges that exceed an island number or cross an existing bridge', () => {
    const puzzle: LoopPuzzle = {
      size: 6,
      islands: [[0, 2, 1], [2, 2, 1], [1, 0, 1], [1, 4, 1]],
      bridges: [[2, 3, 1]],
    };
    let s = loopStateFromPuzzle(puzzle);
    // 先搭横向 C-D（row 1）
    s = dispatchLoop(dispatchLoop(s, { type: 'select', island: 2 }).state, { type: 'select', island: 3 }).state;
    expect(s.lastEvent).toBe('bridge');
    // 再尝试纵向 A-B（col 2）会交叉 → 阻止
    const crossed = dispatchLoop(dispatchLoop(s, { type: 'select', island: 0 }).state, { type: 'select', island: 1 });
    expect(crossed.events).toEqual(['blocked']);
    expect(crossed.state.edges.find((e) => e.a === 0 && e.b === 1)?.count).toBe(0);
    // 超过需求：A-B 先通过另一条无交叉盘面测试
    const p2: LoopPuzzle = { size: 6, islands: [[0, 0, 1], [0, 2, 1]], bridges: [[0, 1, 1]] };
    let t = loopStateFromPuzzle(p2);
    t = dispatchLoop(dispatchLoop(t, { type: 'select', island: 0 }).state, { type: 'select', island: 1 }).state;
    expect(t.status).toBe('done');
    // 再尝试加桥被完成态阻止
    expect(dispatchLoop(dispatchLoop(t, { type: 'select', island: 0 }).state, { type: 'select', island: 1 }).events).toEqual(['blocked']);
  });

  it('hint completes every config with the documented score curve', () => {
    for (const cfg of CONFIGS) {
      const s0 = createStateLoop(5, cfg);
      const { state, clicks } = solveWithHints(s0);
      expect(state.status).toBe('done');
      expect(state.lastVia).toBe('hint');
      expect(state.satisfied).toBe(state.islands.length);
      expect(state.linkedIslands).toBe(state.islands.length);
      expect(state.remaining).toBe(0);
      expect(state.score).toBe(Math.max(200, 1000 - clicks * 100));
      expect(clicks).toBeGreaterThan(0);
      expect(dispatchLoop(state, { type: 'hint' }).events).toEqual(['blocked']);
    }
  });

  it('reset returns the same puzzle and clean progress', () => {
    const s0 = createStateLoop(42, { size: 7, difficulty: 'normal' });
    let s = dispatchLoop(s0, { type: 'hint' }).state;
    s = dispatchLoop(s, { type: 'hint' }).state;
    const r = dispatchLoop(s, { type: 'reset' });
    expect(r.events).toEqual(['reset']);
    expect(r.state).toEqual(s0);
  });
});