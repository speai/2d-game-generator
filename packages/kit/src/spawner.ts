/**
 * Deterministic wave/spawn scheduler. State is plain JSON so kernels can store it
 * directly (and replay it). Entries inside a wave are expected to be ordered by `atMs`.
 */
export interface SpawnEntry {
  /** Milliseconds after the wave starts. */
  atMs: number;
  kind: string;
  x?: number;
  y?: number;
  data?: Record<string, unknown>;
}

export interface SpawnWave {
  entries: SpawnEntry[];
  /** Pause after all entries of this wave have been emitted. */
  restMs?: number;
}

export interface SpawnerState {
  waveIndex: number;
  /** Elapsed time inside the current wave. */
  waveTimeMs: number;
  /** Remaining rest time before the next wave starts. */
  restLeftMs: number;
  /** Next entry index to emit in the current wave. */
  entryIndex: number;
  /** Total active time stepped (rest time excluded). */
  elapsedMs: number;
  done: boolean;
}

export interface SpawnerStep {
  state: SpawnerState;
  spawned: SpawnEntry[];
}

export function createSpawnerState(): SpawnerState {
  return { waveIndex: 0, waveTimeMs: 0, restLeftMs: 0, entryIndex: 0, elapsedMs: 0, done: false };
}

/** Total duration of a wave in ms (last entry's atMs). */
export function waveDuration(wave: SpawnWave): number {
  let max = 0;
  for (const e of wave.entries) if (e.atMs > max) max = e.atMs;
  return max;
}

export function wavesDuration(waves: readonly SpawnWave[]): number {
  let total = 0;
  for (const w of waves) total += waveDuration(w) + Math.max(0, w.restMs ?? 0);
  return total;
}

/**
 * Advances the spawner by `dtMs` and returns every entry whose time has come.
 * Large `dtMs` values cross wave boundaries and rest periods in one call; the
 * result is identical to stepping in small slices (up to floating point ties at
 * exact boundaries).
 */
export function advanceSpawner(state: SpawnerState, waves: readonly SpawnWave[], dtMs: number): SpawnerStep {
  if (dtMs <= 0 || state.done || waves.length === 0) {
    return { state: state.done ? state : { ...state, done: waves.length === 0 }, spawned: [] };
  }

  let s: SpawnerState = { ...state };
  let remaining = dtMs;
  const spawned: SpawnEntry[] = [];
  let guard = 0;

  while (remaining > 1e-9 && !s.done && guard++ < 100_000) {
    if (s.restLeftMs > 0) {
      const used = Math.min(remaining, s.restLeftMs);
      s.restLeftMs -= used;
      remaining -= used;
      if (s.restLeftMs > 1e-9) break;
      s.restLeftMs = 0;
      if (s.waveIndex >= waves.length) {
        s.done = true;
        break;
      }
      continue;
    }

    const wave = waves[s.waveIndex];
    if (!wave) {
      s.done = true;
      break;
    }

    const duration = waveDuration(wave);
    const nextTime = Math.min(s.waveTimeMs + remaining, duration);
    const used = nextTime - s.waveTimeMs;
    s.waveTimeMs = nextTime;
    s.elapsedMs += used;
    remaining -= used;

    while (s.entryIndex < wave.entries.length) {
      const entry = wave.entries[s.entryIndex] as SpawnEntry;
      if (entry.atMs > s.waveTimeMs + 1e-9) break;
      spawned.push(entry);
      s.entryIndex++;
    }

    const waveFinished = s.entryIndex >= wave.entries.length && s.waveTimeMs >= duration - 1e-9;
    if (!waveFinished) {
      // Only possible when remaining is ~0; anything left is guarded by the loop condition.
      if (remaining <= 1e-9) break;
      continue;
    }

    const isLast = s.waveIndex + 1 >= waves.length;
    s.waveIndex += 1;
    s.waveTimeMs = 0;
    s.entryIndex = 0;
    if (isLast) {
      s.done = true;
      s.restLeftMs = 0;
      break;
    }
    s.restLeftMs = Math.max(0, wave.restMs ?? 0);
  }

  return { state: s, spawned };
}

export interface WeightedItem<T> {
  value: T;
  weight: number;
}

/** Deterministic weighted pick driven by any `{ next(): number }` PRNG (e.g. `@games/core` Rng). */
export function weightedPick<T>(rng: { next(): number }, items: readonly WeightedItem<T>[]): T | undefined {
  let total = 0;
  for (const item of items) if (item.weight > 0) total += item.weight;
  if (total <= 0) return undefined;
  let roll = rng.next() * total;
  for (const item of items) {
    if (item.weight <= 0) continue;
    roll -= item.weight;
    if (roll < 0) return item.value;
  }
  const last = items[items.length - 1];
  return last?.value;
}