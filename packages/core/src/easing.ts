/** Easing curves shared by canvas animation and DOM/CSS-driven motion. */
export type Easing = (t: number) => number;

export const ease = {
  linear: (t: number): number => t,

  quadOut: (t: number): number => 1 - (1 - t) * (1 - t),

  cubicOut: (t: number): number => 1 - Math.pow(1 - t, 3),

  quartOut: (t: number): number => 1 - Math.pow(1 - t, 4),

  cubicInOut: (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),

  expoOut: (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),

  /** Overshoots 1 before settling — the "pop" curve. */
  backOut: (t: number): number => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },

  elasticOut: (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
} satisfies Record<string, Easing>;