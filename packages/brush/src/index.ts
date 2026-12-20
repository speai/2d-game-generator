/**
 * @games/brush — zero-dependency canvas brush / mask / region helpers.
 *
 * Pure functions shared by paint-style templates (color by number, scratch-to-reveal,
 * cleaning / wipe effects). Nothing in this package touches DOM or Canvas: templates
 * sample pointer coordinates, feed normalized strokes to these helpers, then render.
 *
 * Coordinate conventions:
 *   - Normalized surface coordinates are x01, y01 in [0, 1] relative to the surface box.
 *   - Radii rx01 / ry01 are also normalized against the same axes, so a circular brush
 *     on a non-square canvas is passed as (radiusPx / width, radiusPx / height).
 *   - Grid masks sample cell centres: ((col + 0.5) / cols, (row + 0.5) / rows).
 */

export interface StrokePoint {
  x: number;
  y: number;
}

export interface GridMask {
  cols: number;
  rows: number;
  /** Row-major 0/1 cells. */
  cells: Uint8Array;
}

export interface RegionLabels {
  /** Row-major component id per cell, or -1 for skipped cells. */
  labels: number[];
  /** Number of connected components. */
  count: number;
  /** Cell count per component. */
  sizes: number[];
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function createMask(cols: number, rows: number): GridMask {
  const c = Math.max(1, Math.floor(Number.isFinite(cols) ? cols : 1));
  const r = Math.max(1, Math.floor(Number.isFinite(rows) ? rows : 1));
  return { cols: c, rows: r, cells: new Uint8Array(c * r) };
}

export function resetMask(mask: GridMask): void {
  mask.cells.fill(0);
}

/**
 * Marks every mask cell whose centre lies inside the ellipse centred at (x01, y01).
 * Returns how many cells were newly revealed.
 */
export function maskReveal(mask: GridMask, x01: number, y01: number, rx01: number, ry01: number): number {
  const x = clamp01(x01);
  const y = clamp01(y01);
  const rx = Math.abs(rx01);
  const ry = Math.abs(ry01);
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 0 || ry <= 0) return 0;
  const c0 = Math.max(0, Math.floor((x - rx) * mask.cols));
  const c1 = Math.min(mask.cols - 1, Math.floor((x + rx) * mask.cols));
  const r0 = Math.max(0, Math.floor((y - ry) * mask.rows));
  const r1 = Math.min(mask.rows - 1, Math.floor((y + ry) * mask.rows));
  let added = 0;
  for (let r = r0; r <= r1; r++) {
    const cy = (r + 0.5) / mask.rows;
    const dy = (cy - y) / ry;
    if (dy * dy > 1) continue;
    for (let c = c0; c <= c1; c++) {
      const cx = (c + 0.5) / mask.cols;
      const dx = (cx - x) / rx;
      if (dx * dx + dy * dy > 1) continue;
      const i = r * mask.cols + c;
      if (mask.cells[i] === 0) {
        mask.cells[i] = 1;
        added += 1;
      }
    }
  }
  return added;
}

export function maskCount(mask: GridMask): number {
  let n = 0;
  for (let i = 0; i < mask.cells.length; i++) if (mask.cells[i]) n += 1;
  return n;
}

export function maskCoverage(mask: GridMask): number {
  const total = mask.cells.length;
  if (total <= 0) return 0;
  return maskCount(mask) / total;
}

/**
 * Linearly samples a stroke from `from` to `to`, returning points after `from` up to
 * and including `to`. Step is measured in the same units as the points.
 */
export function sampleStroke(from: StrokePoint, to: StrokePoint, step: number): StrokePoint[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const s = Number.isFinite(step) && step > 0 ? step : 0.02;
  if (dist <= 1e-9) return [];
  const n = Math.max(1, Math.ceil(dist / s));
  const out: StrokePoint[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    out.push({ x: from.x + dx * t, y: from.y + dy * t });
  }
  // Guarantee the exact endpoint even after float rounding.
  const last = out[out.length - 1] as StrokePoint;
  last.x = to.x;
  last.y = to.y;
  return out;
}

/**
 * Reveals `from`, every interpolated point, and `to` on the mask. Returns newly revealed cells.
 */
export function strokeReveal(
  mask: GridMask,
  from: StrokePoint,
  to: StrokePoint,
  rx01: number,
  ry01: number,
  step = 0.02,
): number {
  let added = 0;
  added += maskReveal(mask, from.x, from.y, rx01, ry01);
  const pts = sampleStroke(from, to, step);
  for (const p of pts) added += maskReveal(mask, p.x, p.y, rx01, ry01);
  return added;
}

/** Maps a normalized point to a row-major cell index, clamped to the grid. */
export function cellIndexAt(x01: number, y01: number, cols: number, rows: number): number {
  const c = Math.min(cols - 1, Math.max(0, Math.floor(clamp01(x01) * cols)));
  const r = Math.min(rows - 1, Math.max(0, Math.floor(clamp01(y01) * rows)));
  return r * cols + c;
}

/** 4-neighbour flood fill: returns sorted-free BFS order of indices sharing `values[start]`. */
export function floodFill(values: readonly number[], cols: number, rows: number, start: number): number[] {
  if (start < 0 || start >= cols * rows || start >= values.length) return [];
  const target = values[start];
  const seen = new Uint8Array(cols * rows);
  const out: number[] = [];
  const queue: number[] = [start];
  seen[start] = 1;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head] as number;
    out.push(i);
    const c = i % cols;
    const r = (i - c) / cols;
    if (c > 0) push(i - 1);
    if (c < cols - 1) push(i + 1);
    if (r > 0) push(i - cols);
    if (r < rows - 1) push(i + cols);
  }
  return out;

  function push(j: number): void {
    if (seen[j]) return;
    if (values[j] !== target) return;
    seen[j] = 1;
    queue.push(j);
  }
}

/**
 * Labels 4-connected components of equal values. Cells whose value equals `skipValue`
 * (default 0) stay -1 and are not assigned to a component.
 */
export function labelRegions(values: readonly number[], cols: number, rows: number, skipValue = 0): RegionLabels {
  const total = cols * rows;
  const labels = new Array<number>(total).fill(-1);
  const sizes: number[] = [];
  let count = 0;
  for (let start = 0; start < total; start++) {
    if (labels[start] !== -1) continue;
    const v = values[start];
    if (v === skipValue) continue;
    const id = count++;
    const cells = floodFill(values, cols, rows, start);
    // floodFill matches only the start value; guard against skipped value.
    for (const idx of cells) {
      if (labels[idx] !== -1) continue;
      labels[idx] = id;
    }
    sizes.push(cells.length);
  }
  return { labels, count, sizes };
}

/** Returns cell indices for one component id produced by labelRegions. */
export function regionCells(labels: readonly number[], regionId: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < labels.length; i++) if (labels[i] === regionId) out.push(i);
  return out;
}