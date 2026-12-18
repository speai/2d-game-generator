import type { GameKernel, KernelEvent } from './kernel';

export interface ReplayLog<C, Config = unknown> {
  kernelId: string;
  kernelVersion: string;
  seed: number;
  config: Config;
  /** Commands in the exact order the player issued them. */
  commands: readonly C[];
}

/**
 * Re-run a recorded command log against a kernel. Because kernels are deterministic,
 * the final state must match the state the client reported. Use this to validate
 * leaderboard submissions on the server.
 *
 * Note: for real-time kernels, tick timing has to be recorded as well — extend the
 * log with step counts when the first real-time kernel lands.
 */
export function runReplay<S, C, E extends KernelEvent, Config>(
  kernel: GameKernel<S, C, E, Config>,
  log: ReplayLog<C, Config>,
): S {
  if (kernel.id !== log.kernelId || kernel.version !== log.kernelVersion) {
    throw new Error(`Replay kernel mismatch: ${log.kernelId}@${log.kernelVersion}`);
  }
  let state = kernel.createInitialState(log.seed, log.config);
  for (const command of log.commands) {
    state = kernel.dispatch(state, command).state;
  }
  return state;
}