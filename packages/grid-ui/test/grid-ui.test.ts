import { describe, expect, it } from 'vitest';
import {
  DIR_VECTORS,
  cellKey,
  directionFromKey,
  directionFromSwipe,
  parseCellKey,
} from '../src/index';

describe('@games/grid-ui pure helpers', () => {
  it('maps arrow keys and WASD to four grid directions', () => {
    expect(directionFromKey('ArrowUp')).toBe('up');
    expect(directionFromKey('ArrowRight')).toBe('right');
    expect(directionFromKey('ArrowDown')).toBe('down');
    expect(directionFromKey('ArrowLeft')).toBe('left');
    expect(directionFromKey('w')).toBe('up');
    expect(directionFromKey('A')).toBe('left');
    expect(directionFromKey('s')).toBe('down');
    expect(directionFromKey('D')).toBe('right');
    expect(directionFromKey('Enter')).toBeNull();
    expect(directionFromKey(' ')).toBeNull();
  });

  it('maps swipe deltas with threshold and dominant axis', () => {
    expect(directionFromSwipe(40, 4)).toBe('right');
    expect(directionFromSwipe(-40, 12)).toBe('left');
    expect(directionFromSwipe(5, 30)).toBe('down');
    expect(directionFromSwipe(-6, -30)).toBe('up');
    expect(directionFromSwipe(12, 12)).toBeNull();
    expect(directionFromSwipe(18, -17, 18)).toBe('right');
    expect(directionFromSwipe(17, 0, 18)).toBeNull();
    expect(directionFromSwipe(10, 0, 0)).toBe('right');
    expect(directionFromSwipe(NaN, NaN)).toBeNull();
  });

  it('round-trips cell keys and keeps direction vectors orthogonal', () => {
    expect(cellKey(3, 7)).toBe('3,7');
    expect(parseCellKey('3,7')).toEqual({ r: 3, c: 7 });
    expect(parseCellKey('bad')).toBeNull();
    expect(parseCellKey('1,2,3')).toBeNull();
    for (const v of Object.values(DIR_VECTORS)) {
      expect(Math.abs(v.dr) + Math.abs(v.dc)).toBe(1);
    }
  });
});