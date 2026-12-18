import type { CloudSave, LeaderboardAction, ReplayEnvelope } from './types';

/** FNV-1a 32-bit over UTF-16 code units; stable and cheap for client-side envelopes. */
export function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** Content checksum for a save payload; detects torn or manually edited local snapshots. */
export function saveChecksum(payload: unknown): string {
  return fnv1a32(canonicalJson(payload));
}

export function createCloudSave<T>(gameId: string, playerId: string, revision: number, updatedAt: number, payload: T): CloudSave<T> {
  return { gameId, playerId, revision, updatedAt, payload, checksum: saveChecksum(payload) };
}

export function isValidCloudSave(value: unknown): value is CloudSave {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<CloudSave>;
  return (
    typeof s.gameId === 'string' &&
    typeof s.playerId === 'string' &&
    typeof s.revision === 'number' &&
    Number.isInteger(s.revision) &&
    s.revision >= 1 &&
    typeof s.updatedAt === 'number' &&
    Number.isFinite(s.updatedAt) &&
    typeof s.checksum === 'string' &&
    s.checksum === saveChecksum(s.payload) &&
    s.payload !== undefined
  );
}

/**
 * Deterministic conflict winner: newer updatedAt wins, then higher revision,
 * then lexicographically smaller checksum. Pure so all devices agree.
 */
export function pickSave(local: CloudSave, remote: CloudSave | null): CloudSave {
  if (!remote) return local;
  if (remote.updatedAt !== local.updatedAt) return remote.updatedAt > local.updatedAt ? remote : local;
  if (remote.revision !== local.revision) return remote.revision > local.revision ? remote : local;
  return remote.checksum < local.checksum ? remote : local;
}

export function replayProof(input: {
  gameId: string;
  playerId: string;
  seed: number;
  score: number;
  actions: readonly LeaderboardAction[];
  createdAt: number;
}): string {
  return fnv1a32(
    canonicalJson({
      gameId: input.gameId,
      playerId: input.playerId,
      seed: input.seed,
      score: input.score,
      actions: input.actions,
      createdAt: input.createdAt,
    }),
  );
}

export function createReplayEnvelope(input: {
  gameId: string;
  playerId: string;
  seed: number;
  score: number;
  actions: readonly LeaderboardAction[];
  createdAt: number;
}): ReplayEnvelope {
  const actions = [...input.actions];
  const base = { ...input, actions };
  return { ...base, proof: replayProof(base) };
}

/** Client-side sanity check; servers still replay actions through the game kernel for anti-cheat. */
export function verifyReplayEnvelope(envelope: ReplayEnvelope, maxActions = 100_000): boolean {
  if (!envelope || typeof envelope !== 'object') return false;
  if (typeof envelope.gameId !== 'string' || !envelope.gameId) return false;
  if (typeof envelope.playerId !== 'string' || !envelope.playerId) return false;
  if (!Number.isInteger(envelope.seed)) return false;
  if (!Number.isInteger(envelope.score) || envelope.score < 0) return false;
  if (!Number.isFinite(envelope.createdAt)) return false;
  if (!Array.isArray(envelope.actions) || envelope.actions.length > maxActions) return false;
  for (const action of envelope.actions) {
    const ok = typeof action === 'string' || typeof action === 'number' || typeof action === 'boolean';
    if (!ok) return false;
  }
  return envelope.proof === replayProof(envelope);
}