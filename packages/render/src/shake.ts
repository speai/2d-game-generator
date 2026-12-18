import type { Container } from 'pixi.js';

/**
 * Screen shake helper. Attach to a dedicated wrapper container whose position
 * is not managed by layout code. Call `update(dtMs)` every frame.
 */
export class Shaker {
  private elapsed = 0;
  private duration = 0;
  private intensity = 0;
  private baseX = 0;
  private baseY = 0;
  /** Set to false under prefers-reduced-motion: shake() becomes a no-op and any running shake is cancelled. */
  enabled = true;

  constructor(private readonly target: Container) {}

  shake(intensity = 8, durationMs = 220): void {
    if (!this.enabled) return;
    if (this.duration <= 0) {
      this.baseX = this.target.x;
      this.baseY = this.target.y;
    }
    this.intensity = Math.max(this.intensity, intensity);
    this.duration = durationMs;
    this.elapsed = 0;
  }

  update(dtMs: number): void {
    if (!this.enabled) {
      if (this.duration > 0) this.cancel();
      return;
    }
    if (this.duration <= 0) return;
    this.elapsed += dtMs;
    const remaining = 1 - this.elapsed / this.duration;
    if (remaining <= 0) {
      this.cancel();
      return;
    }
    const amplitude = this.intensity * remaining * remaining;
    this.target.x = this.baseX + (Math.random() * 2 - 1) * amplitude;
    this.target.y = this.baseY + (Math.random() * 2 - 1) * amplitude;
  }

  /** Stop shaking immediately and restore the original position. */
  cancel(): void {
    if (this.duration > 0) {
      this.target.x = this.baseX;
      this.target.y = this.baseY;
    }
    this.elapsed = 0;
    this.duration = 0;
    this.intensity = 0;
  }
}