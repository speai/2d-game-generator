import { Container, Graphics, Text } from 'pixi.js';
import { ease } from '@games/core';

interface FxItem {
  elapsed: number;
  duration: number;
  view: Container;
  update(linear: number, eased: number): void;
}

export interface BurstOptions {
  x: number;
  y: number;
  color: number;
  count?: number;
  distance?: number;
  durationMs?: number;
  /** Particle radius in px. */
  size?: number;
}

export interface FloatTextOptions {
  x: number;
  y: number;
  color?: number;
  fontSize?: number;
  durationMs?: number;
  rise?: number;
}

const UI_FONT = '"SF Pro Rounded", "Inter", "Segoe UI", system-ui, sans-serif';

/**
 * Lightweight one-shot effects layer: particle bursts and floating score text.
 * Purely cosmetic — safe to skip on low-end devices via a quality flag.
 */
export class FxLayer {
  readonly view = new Container();
  /** When true (prefers-reduced-motion), bursts are skipped and floating text stays static. */
  reducedMotion = false;
  private items: FxItem[] = [];

  get activeCount(): number {
    return this.items.length;
  }

  update(dtMs: number): void {
    if (this.items.length === 0) return;
    const keep: FxItem[] = [];
    for (const item of this.items) {
      item.elapsed += dtMs;
      const linear = Math.min(1, item.elapsed / item.duration);
      item.update(linear, ease.cubicOut(linear));
      if (linear >= 1) {
        item.view.removeFromParent();
        item.view.destroy({ children: true });
      } else {
        keep.push(item);
      }
    }
    this.items = keep;
  }

  burst(opts: BurstOptions): void {
    if (this.reducedMotion) return;
    const count = opts.count ?? 10;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.7;
      const distance = (opts.distance ?? 70) * (0.45 + Math.random() * 0.55);
      const radius = (opts.size ?? 5) * (0.6 + Math.random() * 0.7);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      const duration = (opts.durationMs ?? 420) * (0.75 + Math.random() * 0.4);

      const dot = new Graphics();
      dot.circle(0, 0, radius).fill({ color: opts.color });
      dot.position.set(opts.x, opts.y);
      this.view.addChild(dot);

      this.items.push({
        elapsed: 0,
        duration,
        view: dot,
        update: (linear, eased) => {
          dot.x = opts.x + dx * eased;
          dot.y = opts.y + dy * eased;
          dot.alpha = 1 - linear * linear;
          dot.scale.set(1 - 0.45 * linear);
        },
      });
    }
  }

  floatText(text: string, opts: FloatTextOptions): void {
    const label = new Text({
      text,
      style: {
        fontFamily: UI_FONT,
        fontSize: opts.fontSize ?? 26,
        fontWeight: '800',
        fill: opts.color ?? 0xffffff,
        dropShadow: {
          color: 0x000000,
          alpha: 0.28,
          blur: 4,
          distance: 2,
          angle: Math.PI / 2,
        },
      },
    });
    label.anchor.set(0.5);
    label.position.set(opts.x, opts.y);
    this.view.addChild(label);

    const duration = opts.durationMs ?? 700;
    const rise = opts.rise ?? 46;
    const reduce = this.reducedMotion;
    label.position.set(opts.x, opts.y);
    if (reduce) label.alpha = 1;
    this.items.push({
      elapsed: 0,
      duration,
      view: label,
      update: (linear, eased) => {
        if (reduce) {
          // Static label that only fades out near the end of its lifetime.
          label.alpha = linear > 0.72 ? Math.max(0, 1 - (linear - 0.72) / 0.28) : 1;
          return;
        }
        label.y = opts.y - rise * eased;
        const fadeIn = linear < 0.12 ? linear / 0.12 : 1;
        const fadeOut = linear > 0.55 ? 1 - (linear - 0.55) / 0.45 : 1;
        label.alpha = Math.min(fadeIn, fadeOut);
        label.scale.set(0.82 + 0.26 * eased);
      },
    });
  }

  clear(): void {
    for (const item of this.items) {
      item.view.removeFromParent();
      item.view.destroy({ children: true });
    }
    this.items = [];
  }
}