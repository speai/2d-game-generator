/** Playable bounds in world pixels; (left, top) is the top-left corner. */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CircleBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  invMass: number;
  restitution: number;
  /** True on the frame the body touched the floor with near-zero vertical speed. */
  onGround: boolean;
  /** Immovable body (bumper, peg, wall post): zero inverse mass, never integrated. */
  fixed: boolean;
  tag: string;
}

export interface BodySpec {
  x: number;
  y: number;
  r: number;
  vx?: number;
  vy?: number;
  mass?: number;
  restitution?: number;
  /** Static body that collides with dynamic bodies but never moves. */
  fixed?: boolean;
  tag?: string;
}

export interface WorldOptions {
  gravity?: number;
  /** Horizontal gravity (px/s²); lets a board tilt accelerate bodies sideways. */
  gravityX?: number;
  restitution?: number;
  wallRestitution?: number;
  /** Velocity damping per second (0 = none). */
  damping?: number;
  iterations?: number;
}

export interface PhysicsWorld {
  bounds: Bounds;
  gravity: number;
  gravityX: number;
  restitution: number;
  wallRestitution: number;
  damping: number;
  iterations: number;
  bodies: CircleBody[];
}

export interface WallEvent {
  id: number;
  side: 'left' | 'right' | 'top' | 'bottom';
  impact: number;
  x: number;
  y: number;
}

export interface CircleCollisionEvent {
  a: number;
  b: number;
  impact: number;
  /** Contact point (midpoint between the two centers at the contact normal). */
  x: number;
  y: number;
}

export interface WorldStepResult {
  wallHits: WallEvent[];
  collisions: CircleCollisionEvent[];
}

export interface ProjectileSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r?: number;
  gravity?: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  gravity: number;
  age: number;
}

export interface TrajectoryPoint {
  x: number;
  y: number;
  t: number;
}

export interface PredictOptions {
  steps?: number;
  dt?: number;
  bounds?: Bounds;
}

export interface SegmentHit {
  hit: boolean;
  /** Parameter along the segment [0, 1]. */
  t: number;
  x: number;
  y: number;
  distance: number;
}

export interface BallisticVelocity {
  vx: number;
  vy: number;
}