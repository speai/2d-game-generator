export interface Point {
  x: number;
  y: number;
}

export type SwipeDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Classify a pointer movement as a swipe direction.
 * `minDistance` is in CSS pixels; 24–28 works well for thumb swipes on phones.
 */
export function classifySwipe(from: Point, to: Point, minDistance = 24): SwipeDirection | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < minDistance) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}