import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WINDOWS,
  PENTATONIC_MAJOR,
  accuracyAt,
  applyGrade,
  chargePower,
  clamp01,
  comboMultiplier,
  createCombo,
  cycle01,
  gradeQuality,
  judgeOffset,
  judgePosition,
  laneFromKey,
  laneFromX,
  positionError,
  scaleSemitone,
  semitoneFreq,
} from '../src/index';

describe('@games/timing judgement', () => {
  it('judges offsets against perfect / good / ok / miss windows', () => {
    expect(judgeOffset(0)).toBe('perfect');
    expect(judgeOffset(-DEFAULT_WINDOWS.perfect)).toBe('perfect');
    expect(judgeOffset(DEFAULT_WINDOWS.perfect + 1)).toBe('good');
    expect(judgeOffset(DEFAULT_WINDOWS.good + 1)).toBe('ok');
    expect(judgeOffset(DEFAULT_WINDOWS.ok + 1)).toBe('miss');
    expect(judgeOffset(Number.NaN)).toBe('miss');
    expect(judgeOffset(70, { perfect: 40, good: 80, ok: 120 })).toBe('good');
  });

  it('judges meter positions against zone bands and handles edges', () => {
    const zone = { center: 0.5, halfWidth: 0.2, perfectHalf: 0.05, goodHalf: 0.1 };
    expect(judgePosition(0.5, zone)).toBe('perfect');
    expect(judgePosition(0.54, zone)).toBe('perfect');
    expect(judgePosition(0.59, zone)).toBe('good');
    expect(judgePosition(0.68, zone)).toBe('ok');
    expect(judgePosition(0.71, zone)).toBe('miss');
    expect(judgePosition(1, zone)).toBe('miss');
    expect(judgePosition(0.5, { center: 0.5, halfWidth: 0 })).toBe('miss');
    // Defaults derive perfect/good from halfWidth.
    expect(judgePosition(0.5, { center: 0.5, halfWidth: 0.25 })).toBe('perfect');
    expect(judgePosition(0.66, { center: 0.5, halfWidth: 0.25 })).toBe('ok');
  });

  it('computes accuracy, clamp and grade quality monotonically', () => {
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(positionError(0.75)).toBeCloseTo(0.25, 6);
    expect(accuracyAt(0.5)).toBe(1);
    expect(accuracyAt(0.75)).toBe(0.5);
    expect(accuracyAt(0)).toBe(0);
    expect(gradeQuality('perfect')).toBe(1);
    expect(gradeQuality('good')).toBeGreaterThan(gradeQuality('ok'));
    expect(gradeQuality('miss')).toBe(0);
  });
});

describe('@games/timing meters and charge', () => {
  it('cycles a triangle wave 0→1→0 and handles invalid periods', () => {
    expect(cycle01(0, 1000)).toBe(0);
    expect(cycle01(250, 1000)).toBeCloseTo(0.5, 6);
    expect(cycle01(500, 1000)).toBe(1);
    expect(cycle01(750, 1000)).toBeCloseTo(0.5, 6);
    expect(cycle01(1000, 1000)).toBe(0);
    expect(cycle01(-250, 1000)).toBeCloseTo(0.5, 6);
    expect(cycle01(250, 1000, 0.25)).toBe(1);
    expect(cycle01(100, 0)).toBe(0);
  });

  it('ramps charge linearly and clamps', () => {
    expect(chargePower(0, 1000)).toBe(0);
    expect(chargePower(500, 1000)).toBe(0.5);
    expect(chargePower(1500, 1000)).toBe(1);
    expect(chargePower(100, 0)).toBe(0);
  });
});

describe('@games/timing combo scoring', () => {
  it('builds combo multiplier every three hits up to the cap and resets on miss', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(2)).toBe(1);
    expect(comboMultiplier(3)).toBe(1.5);
    expect(comboMultiplier(6)).toBe(2);
    expect(comboMultiplier(99)).toBe(4);
    expect(comboMultiplier(99, 2)).toBe(2);

    let state = createCombo();
    const perfect = applyGrade(state, 'perfect', 100);
    expect(perfect.gained).toBe(100);
    expect(perfect.state.combo).toBe(1);
    state = applyGrade(perfect.state, 'good', 100).state;
    expect(state.combo).toBe(2);
    expect(state.best).toBe(2);
    expect(state.total).toBe(172);
    state = applyGrade(state, 'ok', 100).state;
    expect(state.combo).toBe(3);
    expect(state.total).toBe(172 + 63);
    const miss = applyGrade(state, 'miss', 100);
    expect(miss.gained).toBe(0);
    expect(miss.state.combo).toBe(0);
    expect(miss.state.best).toBe(3);
    expect(miss.state.total).toBe(state.total);
  });
});

describe('@games/timing lanes and notes', () => {
  it('maps pointer x and keys to lanes safely', () => {
    expect(laneFromX(0, 400, 4)).toBe(0);
    expect(laneFromX(99, 400, 4)).toBe(0);
    expect(laneFromX(100, 400, 4)).toBe(1);
    expect(laneFromX(399.9, 400, 4)).toBe(3);
    expect(laneFromX(400.1, 400, 4)).toBe(-1);
    expect(laneFromX(25, 400, 4, 50)).toBe(-1);
    expect(laneFromX(100, 400, 4, 50)).toBe(0);
    expect(laneFromX(200, 0, 4)).toBe(-1);
    expect(laneFromKey('a', 4)).toBe(0);
    expect(laneFromKey('S', 4)).toBe(1);
    expect(laneFromKey('d', 4)).toBe(2);
    expect(laneFromKey('f', 4)).toBe(3);
    expect(laneFromKey('ArrowRight', 4)).toBe(3);
    expect(laneFromKey('ArrowUp', 3)).toBe(2);
    expect(laneFromKey('ArrowRight', 3)).toBeNull();
    expect(laneFromKey('x', 4)).toBeNull();
  });

  it('derives equal-temperament frequencies and wraps scale degrees by octave', () => {
    expect(semitoneFreq(0)).toBeCloseTo(261.6256, 3);
    expect(semitoneFreq(12)).toBeCloseTo(523.2512, 3);
    expect(semitoneFreq(Number.NaN)).toBeCloseTo(261.6256, 3);
    expect(semitoneFreq(999)).toBeLessThanOrEqual(12000);
    expect(scaleSemitone(0, PENTATONIC_MAJOR)).toBe(0);
    expect(scaleSemitone(4, PENTATONIC_MAJOR)).toBe(9);
    expect(scaleSemitone(5, PENTATONIC_MAJOR)).toBe(12);
    expect(scaleSemitone(-1, PENTATONIC_MAJOR)).toBe(-3);
    expect(scaleSemitone(3, [])).toBe(0);
  });
});