export interface KernelEvent {
  readonly type: string;
}

export interface StepResult<S, E extends KernelEvent = KernelEvent> {
  readonly state: S;
  readonly events: readonly E[];
}

/**
 * Contract every gameplay kernel implements.
 *
 * Design rules:
 * - State must be plain, serializable data. No sprites, DOM nodes, callbacks or class instances.
 * - dispatch/tick must be pure: same state + same input => same result (use `Rng`, never Math.random).
 * - `events` describe what happened for the presentation layer; they are not part of state.
 * - `checksum` lets the server/replay verify a run without trusting the client.
 */
export interface GameKernel<S, C, E extends KernelEvent = KernelEvent, Config = unknown> {
  readonly id: string;
  readonly version: string;
  readonly mode: 'turn-based' | 'real-time';

  createInitialState(seed: number, config: Config): S;
  dispatch(state: S, command: C): StepResult<S, E>;
  /** Only for real-time kernels: advance the simulation by a fixed dt. */
  tick?(state: S, dtMs: number): StepResult<S, E>;

  isTerminal(state: S): boolean;
  score(state: S): number;
  checksum(state: S): string;
}