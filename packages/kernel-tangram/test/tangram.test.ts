import { describe, expect, it } from 'vitest';
import { polygonCentroid, polygonEquals } from '@games/space';
import {
  TANGRAM_PIECE_ORDER,
  TANGRAM_SHAPES,
  createStateTangram,
  dispatchTangram,
  findTangramTargetPose,
  normalizeConfigTangram,
  tangramPiecePolygon,
  tangramProgress,
  tangramSilhouetteHull,
  type StateTangram,
} from '../src/index';

describe('kernel-tangram config, geometry & targets', () => {
  it('normalizes shape and guide config', () => {
    expect(normalizeConfigTangram()).toEqual({ shape: 'square', guide: 'on' });
    expect(normalizeConfigTangram({ shape: 'triangle', guide: 'off' })).toEqual({ shape: 'triangle', guide: 'off' });
    expect(normalizeConfigTangram({ shape: 'slant', guide: 'on' })).toEqual({ shape: 'slant', guide: 'on' });
    expect(normalizeConfigTangram({ shape: 'cat', guide: 'yes' })).toEqual({ shape: 'square', guide: 'on' });
  });

  it('defines 7 non-overlapping pieces with positive area', () => {
    const s = createStateTangram(1, { shape: 'square', guide: 'on' });
    expect(s.pieces).toHaveLength(7);
    expect(s.pieces.map((p) => p.id)).toEqual([...TANGRAM_PIECE_ORDER]);
    const areas = s.pieces.map((p) => {
      const pts = tangramPiecePolygon(p);
      return Math.abs(pts.reduce((sum, a, i) => sum + a.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * a.y, 0) / 2);
    });
    expect(areas.map((a) => Math.round(a * 2) / 2)).toEqual([4, 4, 2, 2, 1, 1, 2]);
    expect(areas.reduce((a, b) => a + b, 0)).toBeCloseTo(16, 6);
  });

  it('finds a reachable rigid pose for every piece in all 3 silhouettes', () => {
    for (const shape of TANGRAM_SHAPES) {
      const s = createStateTangram(9, { shape, guide: 'off' });
      for (const id of TANGRAM_PIECE_ORDER) {
        const pose = findTangramTargetPose(s, id);
        const poly = tangramPiecePolygon({ id, ...pose });
        expect(polygonEquals(poly, s.targets[id], 1e-3)).toBe(true);
      }
      const hull = tangramSilhouetteHull(s);
      expect(hull.length).toBeGreaterThanOrEqual(3);
      const area = Math.abs(hull.reduce((sum, a, i) => sum + a.x * hull[(i + 1) % hull.length].y - hull[(i + 1) % hull.length].x * a.y, 0) / 2);
      expect(area).toBeCloseTo(16, 3);
    }
  });
});

describe('kernel-tangram interaction', () => {
  it('moves unlocked pieces, clamps inside workspace, and never moves locked ones', () => {
    const s = createStateTangram(3, { shape: 'square' });
    const r = dispatchTangram(s, { type: 'move', id: 'L1', x: 5.5, y: 2.5 });
    expect(r.state.pieces[0]).toMatchObject({ x: 5.5, y: 2.5 });
    expect(r.state.lastEvent).toBe('move');
    const clamped = dispatchTangram(s, { type: 'move', id: 'L1', x: 99, y: -5 });
    expect(clamped.state.pieces[0].x).toBe(10);
    expect(clamped.state.pieces[0].y).toBe(0);
    const bad = dispatchTangram(s, { type: 'move', id: 'L1', x: NaN, y: 1 });
    expect(bad.events).toEqual(['blocked']);
  });

  it('rotates in 45-degree steps and flips the parallelogram', () => {
    const s = createStateTangram(5, { shape: 'square' });
    let r = dispatchTangram(s, { type: 'rotate', id: 'L1' });
    expect(r.state.pieces[0].rot).toBe(45);
    expect(r.events).toEqual(['rotate']);
    r = dispatchTangram(r.state, { type: 'rotate', id: 'L1', delta: 315 });
    expect(r.state.pieces[0].rot).toBe(0);
    const before = tangramPiecePolygon(s.pieces[6]);
    const flipped = dispatchTangram(s, { type: 'flip', id: 'P' });
    expect(flipped.state.pieces[6].flip).toBe(true);
    expect(polygonEquals(before, tangramPiecePolygon(flipped.state.pieces[6]), 1e-3)).toBe(false);
  });

  it('snaps when close and orientation matches; rejects wrong rotation or far drop', () => {
    const s = createStateTangram(7, { shape: 'square', guide: 'on' });
    const pose = findTangramTargetPose(s, 'P');
    const pIdx = s.pieces.findIndex((p) => p.id === 'P');
    expect(pose.flip).toBe(true); // 平行四边形的目标格需要镜像
    // 位置对、朝向不对：不吸附
    let r = dispatchTangram(s, { type: 'move', id: 'P', x: pose.x, y: pose.y });
    expect(r.state.pieces[pIdx].locked).toBe(false);
    expect(dispatchTangram(r.state, { type: 'drop', id: 'P' }).state.placed).toBe(0);
    // 翻转并旋转到目标姿态，再拖到目标中心附近，放下即吸附
    let st: StateTangram = s;
    if (pose.flip) st = dispatchTangram(st, { type: 'flip', id: 'P' }).state;
    let turns = 0;
    while (st.pieces[pIdx].rot !== pose.rot && turns < 8) {
      st = dispatchTangram(st, { type: 'rotate', id: 'P' }).state;
      turns++;
    }
    st = dispatchTangram(st, { type: 'move', id: 'P', x: pose.x + 0.1, y: pose.y - 0.1 }).state;
    const dropped = dispatchTangram(st, { type: 'drop', id: 'P' });
    expect(dropped.events).toEqual(['snap']);
    expect(dropped.state.pieces[pIdx].locked).toBe(true);
    expect(dropped.state.placed).toBe(1);
    expect(dropped.state.pieces[pIdx].x).toBeCloseTo(pose.x, 6);
    expect(dispatchTangram(dropped.state, { type: 'move', id: 'P', x: 1, y: 1 }).events).toEqual(['blocked']);
  });

  it('does not snap when the center is outside snap radius even if pose is right', () => {
    const s = createStateTangram(8, { shape: 'square' });
    const pose = findTangramTargetPose(s, 'M');
    let st: StateTangram = s;
    const idx = st.pieces.findIndex((p) => p.id === 'M');
    let guard = 0;
    while ((st.pieces[idx].rot !== pose.rot || st.pieces[idx].flip !== pose.flip) && guard < 20) {
      st = dispatchTangram(st, { type: 'rotate', id: 'M' }).state;
      guard++;
    }
    st = dispatchTangram(st, { type: 'move', id: 'M', x: pose.x + 2, y: pose.y }).state;
    const dropped = dispatchTangram(st, { type: 'drop', id: 'M' });
    expect(dropped.state.placed).toBe(0);
    expect(dropped.state.lastEvent).toBe('drop');
  });

  it('hint places one piece at its target and wins only after all 7', () => {
    let s = createStateTangram(12, { shape: 'slant', guide: 'off' });
    for (let i = 1; i <= 6; i++) {
      const r = dispatchTangram(s, { type: 'hint' });
      s = r.state;
      expect(s.placed).toBe(i);
      expect(s.hints).toBe(i);
      expect(s.status).toBe('playing');
    }
    const last = dispatchTangram(s, { type: 'hint' });
    expect(last.events).toEqual(['hint', 'win']);
    expect(last.state.status).toBe('done');
    expect(last.state.score).toBe(100);
    expect(last.state.lastVia).toBe('hint');
    expect(tangramProgress(last.state).locked).toHaveLength(7);
    expect(dispatchTangram(last.state, { type: 'hint' }).events).toEqual(['blocked']);
  });

  it('reset returns a clean copy of the same silhouette', () => {
    const s0 = createStateTangram(21, { shape: 'slant', guide: 'on' });
    let s = dispatchTangram(s0, { type: 'hint' }).state;
    s = dispatchTangram(s, { type: 'move', id: 'L1', x: 2, y: 2 }).state;
    const r = dispatchTangram(s, { type: 'reset' });
    expect(r.events).toEqual(['reset']);
    expect(r.state).toEqual(s0);
    expect(polygonCentroid(r.state.targets.L1).x).toBeGreaterThan(0);
  });
});