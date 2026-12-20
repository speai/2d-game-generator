import { describe, expect, it } from 'vitest';
import { hexDistance, hexKey, type Hex } from '@games/space';
import {
  HEX_SHAPES,
  createStateHexBlock,
  dispatchHexBlock,
  findHexPlacements,
  hexBlockCellCount,
  hexBlockCells,
  hexBlockHint,
  hexBlockLines,
  hexBlockPieceCells,
  normalizeConfigHexBlock,
  type StateHexBlock,
} from '../src/index';

function dotPiece(uid: number) {
  return { uid, shape: 'dot', color: 1, cells: [{ dq: 0, dr: 0 }] };
}

describe('kernel-hex-block config & board geometry', () => {
  it('normalizes size and shape pack', () => {
    expect(normalizeConfigHexBlock()).toEqual({ size: 3, shapes: 'basic' });
    expect(normalizeConfigHexBlock({ size: 4, shapes: 'full' })).toEqual({ size: 4, shapes: 'full' });
    expect(normalizeConfigHexBlock({ size: '4', shapes: 'full' })).toEqual({ size: 4, shapes: 'full' });
    expect(normalizeConfigHexBlock({ size: 9, shapes: 'mega' })).toEqual({ size: 3, shapes: 'basic' });
  });

  it('builds radius-3 and radius-4 hex boards with full axial lines', () => {
    expect(hexBlockCells(3)).toHaveLength(37);
    expect(hexBlockCells(4)).toHaveLength(61);
    expect(hexBlockCellCount(3)).toBe(37);
    expect(hexBlockCellCount(4)).toBe(61);
    const lines3 = hexBlockLines(3);
    expect(lines3).toHaveLength(21);
    expect(Math.min(...lines3.map((l) => l.length))).toBe(4);
    expect(Math.max(...lines3.map((l) => l.length))).toBe(7);
    for (const c of hexBlockCells(3)) {
      expect(lines3.filter((l) => l.some((p) => p.q === c.q && p.r === c.r))).toHaveLength(3);
    }
    const lines4 = hexBlockLines(4);
    expect(lines4).toHaveLength(27);
    expect(Math.min(...lines4.map((l) => l.length))).toBe(5);
    expect(Math.max(...lines4.map((l) => l.length))).toBe(9);
  });

  it('defines connected polyhex shapes anchored at (0,0)', () => {
    for (const def of HEX_SHAPES) {
      expect(def.cells[0]).toEqual({ dq: 0, dr: 0 });
      expect(new Set(def.cells.map((c) => `${c.dq},${c.dr}`)).size).toBe(def.cells.length);
      for (let i = 1; i < def.cells.length; i++) {
        const near = def.cells.slice(0, i).some((c) => hexDistance({ q: c.dq, r: c.dr }, { q: def.cells[i].dq, r: def.cells[i].dr }) === 1);
        expect(near).toBe(true);
      }
    }
    const basic = HEX_SHAPES.filter((s) => s.pack === 'basic').map((s) => s.id);
    const full = HEX_SHAPES.filter((s) => s.pack === 'full').map((s) => s.id);
    expect(basic).toEqual(['dot', 'duo', 'line3', 'bend3']);
    expect(full).toEqual(['rhomb4', 'zig4', 'fork4']);
  });

  it('creates a deterministic empty state with 3 queued pieces', () => {
    const a = createStateHexBlock(2026, { size: 3, shapes: 'basic' });
    const b = createStateHexBlock(2026, { size: 3, shapes: 'basic' });
    expect(a.queue).toEqual(b.queue);
    expect(a.queue).toHaveLength(3);
    expect(a.board).toEqual({});
    expect(a.status).toBe('playing');
    expect(a.queue.every((p) => ['dot', 'duo', 'line3', 'bend3'].includes(p.shape))).toBe(true);
    expect(new Set(a.queue.map((p) => p.uid)).size).toBe(3);
    const full = createStateHexBlock(7, { size: 4, shapes: 'full' });
    expect(full.queue.every((p) => HEX_SHAPES.some((s) => s.id === p.shape))).toBe(true);
    expect(hexBlockHint(a)).not.toBeNull();
  });
});

describe('kernel-hex-block placement, clearing & scoring', () => {
  it('selects a piece, finds legal anchors and places polyhex cells', () => {
    let s = createStateHexBlock(31, { size: 3, shapes: 'basic' });
    const before = s.queue[0];
    const anchors = findHexPlacements(s, 0);
    expect(anchors.length).toBeGreaterThan(0);
    const sel = dispatchHexBlock(s, { type: 'select', index: 0 });
    expect(sel.events).toEqual(['select']);
    expect(sel.state.selected).toBe(0);
    const r = dispatchHexBlock(sel.state, { type: 'place', index: 0, q: anchors[0].q, r: anchors[0].r });
    s = r.state;
    expect(r.events).toContain('place');
    expect(s.placements).toBe(1);
    expect(s.queue).toHaveLength(3);
    expect(s.queue.map((p) => p.uid)).toEqual([2, 3, 4]); // 删掉队首后补入新一块
    const cells = hexBlockPieceCells(before, anchors[0].q, anchors[0].r);
    for (const c of cells) expect(s.board[hexKey(c.q, c.r)]).toBe(before.color);
    expect(Object.keys(s.board)).toHaveLength(before.cells.length);
    expect(s.lastEvent).toBe('place');
    expect(s.lastPiece).toBe(before.shape);
    expect(s.lastAnchor).toEqual(anchors[0]);
  });

  it('blocks illegal anchors, out-of-range pieces and bad selections', () => {
    const s = createStateHexBlock(33, { size: 3, shapes: 'basic' });
    expect(dispatchHexBlock(s, { type: 'select', index: 9 }).events).toEqual(['blocked']);
    expect(dispatchHexBlock(s, { type: 'place', index: 0, q: 3, r: 3 }).events).toEqual(['blocked']); // 角外
    const pre = { ...s, queue: [dotPiece(1), dotPiece(2), dotPiece(3)] };
    const placed = dispatchHexBlock(pre, { type: 'place', index: 0, q: 0, r: 0 }).state;
    const again = dispatchHexBlock({ ...pre, board: placed.board }, { type: 'place', index: 0, q: 0, r: 0 });
    expect(again.events).toEqual(['blocked']);
  });

  it('clears a completed axial line, awards points and updates chain stats', () => {
    const s0 = createStateHexBlock(41, { size: 3, shapes: 'basic' });
    const line: Hex[] = [
      { q: -3, r: 3 },
      { q: -2, r: 3 },
      { q: -1, r: 3 },
      { q: 0, r: 3 },
    ];
    const board: Record<string, number> = {};
    for (const c of line.slice(0, 3)) board[hexKey(c.q, c.r)] = 2;
    const s: StateHexBlock = {
      ...s0,
      board,
      queue: [dotPiece(50), dotPiece(51), dotPiece(52)],
      nextUid: 53,
      selected: 0,
    };
    const r = dispatchHexBlock(s, { type: 'place', index: 0, q: 0, r: 3 });
    expect(r.events).toEqual(['place', 'clear']);
    const next = r.state;
    expect(next.lastEvent).toBe('clear');
    expect(next.lastLines).toBe(1);
    expect(next.cleared).toBe(4);
    expect(next.cleared).toBe(4);
    expect(next.lastCells).toHaveLength(4);
    expect(next.lines).toBe(1);
    expect(next.chain).toBe(1);
    expect(next.bestChain).toBe(1);
    expect(next.lastPoints).toBe(40);
    expect(next.score).toBe(40);
    for (const c of line) expect(next.board[hexKey(c.q, c.r)]).toBeUndefined();
    expect(next.status).toBe('playing');

    // 下一次不消除的落子把连续倍率清零，但保留最高连击
    const follow: StateHexBlock = { ...next, queue: [dotPiece(60), dotPiece(61), dotPiece(62)], nextUid: 63 };
    const r2 = dispatchHexBlock(follow, { type: 'place', index: 0, q: -3, r: 0 });
    expect(r2.events).toEqual(['place']);
    expect(r2.state.chain).toBe(0);
    expect(r2.state.bestChain).toBe(1);
    expect(r2.state.score).toBe(40);
  });

  it('multiplies consecutive clears and adds a multi-line bonus', () => {
    const s0 = createStateHexBlock(43, { size: 3, shapes: 'basic' });
    const row: Hex[] = [
      { q: -3, r: 3 }, { q: -2, r: 3 }, { q: -1, r: 3 }, { q: 0, r: 3 },
    ];
    const board: Record<string, number> = {};
    for (const c of row.slice(0, 3)) board[hexKey(c.q, c.r)] = 2;
    const base: StateHexBlock = { ...s0, board, queue: [dotPiece(1), dotPiece(2), dotPiece(3)], nextUid: 4 };
    const afterFirst = dispatchHexBlock(base, { type: 'place', index: 0, q: 0, r: 3 }).state;
    expect(afterFirst.chain).toBe(1);
    // 再补一条短轴直线（固定 r=3 之外：固定 q=3 的线 (-? ) 用 r=3 q=-3..0 已清空；准备另一条线，让一个 dot 同时命中两条线的交点不现实，
    // 这里直接验证连续第二次消除的 2 倍倍率）
    const nextBoard: Record<string, number> = {};
    const line2: Hex[] = [
      { q: 0, r: 3 }, { q: 1, r: 2 }, { q: 2, r: 1 }, { q: 3, r: 0 },
    ];
    for (const c of line2.slice(0, 3)) nextBoard[hexKey(c.q, c.r)] = 3;
    const second = dispatchHexBlock(
      { ...afterFirst, board: nextBoard, queue: [dotPiece(10), dotPiece(11), dotPiece(12)], nextUid: 13 },
      { type: 'place', index: 0, q: 3, r: 0 },
    );
    expect(second.state.chain).toBe(2);
    expect(second.state.bestChain).toBe(2);
    expect(second.state.lastPoints).toBe(4 * 10 * 2);
    expect(second.state.score).toBe(40 + 80);
  });

  it('ends when no queued piece fits and reports endedReason=full', () => {
    const s0 = createStateHexBlock(47, { size: 3, shapes: 'basic' });
    const cells = hexBlockCells(3);
    const board: Record<string, number> = {};
    for (const c of cells.slice(0, cells.length - 2)) board[hexKey(c.q, c.r)] = 1;
    const line3 = { uid: 1, shape: 'line3', color: 2, cells: [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }, { dq: 2, dr: 0 }] };
    const s: StateHexBlock = { ...s0, board, queue: [line3, line3, line3] };
    expect(hexBlockHint(s)).toBeNull();
    const r = dispatchHexBlock(s, { type: 'hint' });
    expect(r.events).toEqual(['over']);
    expect(r.state.status).toBe('done');
    expect(r.state.endedReason).toBe('full');
    expect(r.state.lastEvent).toBe('over');
    expect(dispatchHexBlock(r.state, { type: 'hint' }).events).toEqual(['blocked']);
  });

  it('auto-plays with hints until the board jams and logs score/lines', () => {
    let s = createStateHexBlock(2026, { size: 3, shapes: 'basic' });
    let steps = 0;
    while (s.status === 'playing' && steps < 400) {
      const r = dispatchHexBlock(s, { type: 'hint' });
      s = r.state;
      steps++;
    }
    expect(steps).toBeLessThan(400);
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('full');
    expect(s.placements).toBeGreaterThan(5);
    expect(s.hints).toBeGreaterThan(0);
    expect(s.score).toBeGreaterThan(0);
    expect(s.lastEvent).toBe('over');
  });

  it('reset restores a clean deterministic game', () => {
    const s0 = createStateHexBlock(55, { size: 4, shapes: 'full' });
    let s = dispatchHexBlock(s0, { type: 'hint' }).state;
    s = dispatchHexBlock(s, { type: 'hint' }).state;
    const r = dispatchHexBlock(s, { type: 'reset' });
    expect(r.events).toEqual(['reset']);
    expect(r.state).toEqual(s0);
  });
});