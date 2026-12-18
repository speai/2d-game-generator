import { ease, type Easing } from './easing';

export interface TweenOpts {
  /** Milliseconds to wait before the tween starts. Default 0. */
  delay?: number;
  /** Defaults to ease.quadOut. */
  ease?: Easing;
  onUpdate?: () => void;
  onComplete?: () => void;
}

export interface TweenHandle {
  readonly done: boolean;
  cancel(): void;
}

type NumericKeys<T> = { [K in keyof T]-?: T[K] extends number ? K : never }[keyof T];

interface Task {
  elapsed: number;
  delay: number;
  duration: number;
  ease: Easing;
  state: 'active' | 'done' | 'cancelled';
  step: (eased: number, linear: number) => void;
  onUpdate?: () => void;
  onComplete?: () => void;
}

/**
 * Minimal time-based tween manager. Call `update(dtMs)` once per simulation step.
 * Rendering-agnostic: works on plain objects, DOM values, or Pixi display objects.
 */
export class Tweens {
  private tasks: Task[] = [];

  get size(): number {
    return this.tasks.length;
  }

  add(
    durationMs: number,
    step: (eased: number, linear: number) => void,
    opts: TweenOpts = {},
  ): TweenHandle {
    const task: Task = {
      elapsed: 0,
      delay: Math.max(0, opts.delay ?? 0),
      duration: Math.max(1, durationMs),
      ease: opts.ease ?? ease.quadOut,
      state: 'active',
      step,
      onUpdate: opts.onUpdate,
      onComplete: opts.onComplete,
    };
    this.tasks.push(task);
    return {
      get done() {
        return task.state !== 'active';
      },
      cancel: () => {
        if (task.state === 'active') task.state = 'cancelled';
      },
    };
  }

  /** Tweens numeric properties of any object (e.g. `{ x, y }` or a Pixi `scale`). */
  to<T extends object>(
    target: T,
    props: Partial<Record<NumericKeys<T>, number>>,
    durationMs: number,
    opts: TweenOpts = {},
  ): TweenHandle {
    const keys = Object.keys(props) as (keyof T)[];
    const from = new Map<keyof T, number>();
    for (const k of keys) from.set(k, Number(target[k]));

    return this.add(
      durationMs,
      (eased) => {
        for (const k of keys) {
          const start = from.get(k) as number;
          const end = props[k as NumericKeys<T>] as number;
          (target as unknown as Record<keyof T, number>)[k] = start + (end - start) * eased;
        }
      },
      opts,
    );
  }

  update(dtMs: number): void {
    if (this.tasks.length === 0 || dtMs <= 0) return;
    const snapshot = this.tasks.slice();
    const completed: Task[] = [];

    for (const task of snapshot) {
      if (task.state !== 'active') continue;
      task.elapsed += dtMs;
      if (task.elapsed < task.delay) continue;

      const linear = Math.min(1, (task.elapsed - task.delay) / task.duration);
      if (linear >= 1) task.state = 'done';
      task.step(task.ease(linear), linear);
      task.onUpdate?.();
      if (task.state === 'done') completed.push(task);
    }

    if (this.tasks.some((t) => t.state !== 'active')) {
      this.tasks = this.tasks.filter((t) => t.state === 'active');
    }
    for (const task of completed) task.onComplete?.();
  }

  clear(): void {
    for (const task of this.tasks) {
      if (task.state === 'active') task.state = 'cancelled';
    }
    this.tasks = [];
  }
}