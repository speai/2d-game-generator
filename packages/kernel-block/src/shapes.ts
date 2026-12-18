import type { BlockShapePack } from './types';

type Shape = readonly (readonly [number, number])[];

/** Cell offsets normalised so min row and min col are 0. */
function shape(rows: string[]): Shape {
  const out: Array<readonly [number, number]> = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === '#') out.push([r, c]);
  });
  return out;
}

const CLASSIC: readonly Shape[] = [
  shape(['#']),
  shape(['##']),
  shape(['###']),
  shape(['####']),
  shape(['#', '#']),
  shape(['#', '#', '#']),
  shape(['#', '#', '#', '#']),
  shape(['##', '##']),
  shape(['###', '#..']),
  shape(['###', '..#']),
  shape(['#..', '###']),
  shape(['..#', '###']),
  shape(['##', '#.', '##']),
  shape(['###', '.#.']),
  shape(['##.', '.##']),
  shape(['.##', '##.']),
];

const BIG: readonly Shape[] = [
  shape(['#']),
  shape(['##']),
  shape(['###']),
  shape(['#####']),
  shape(['##', '##']),
  shape(['###', '###']),
  shape(['###', '###', '###']),
  shape(['#..', '#..', '###']),
  shape(['###', '###', '#..']),
  shape(['####', '####']),
  shape(['#...', '####']),
  shape(['.###', '###.']),
  shape(['##..', '.###', '..#']),
  shape(['#.#', '###', '#..']),
];

export const BLOCK_SHAPES: Record<BlockShapePack, readonly Shape[]> = {
  classic: CLASSIC,
  big: BIG,
};

export function shapeCells(pack: BlockShapePack, index: number): Shape {
  const list = BLOCK_SHAPES[pack];
  return list[((index % list.length) + list.length) % list.length] as Shape;
}