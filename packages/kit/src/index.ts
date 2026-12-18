export { ObjectPool } from './pool';
export type { PoolOptions, PoolStats } from './pool';
export {
  clamp,
  lerp,
  vecLength,
  normalizeVec,
  rectsOverlap,
  pointInRect,
  circlesOverlap,
  closestPointOnRect,
  circleRectOverlap,
  resolveCircleRect,
  resolveCircles,
  bounceVelocity,
  separateCircleRect,
  separateCircles,
  sweepCircleRect,
} from './collision';
export type { Vec2, Circle, Rect, CollisionHit } from './collision';
export { createSpawnerState, waveDuration, wavesDuration, advanceSpawner, weightedPick } from './spawner';
export type { SpawnEntry, SpawnWave, SpawnerState, SpawnerStep, WeightedItem } from './spawner';
export { InputBuffer, AxisInput, HitStop, DEFAULT_AXIS_KEYS } from './input';
export type { BufferedInput, AxisKey } from './input';