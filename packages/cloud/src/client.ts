import { DEFAULT_REMOTE_CONFIG, cacheRemoteConfig, pickRemoteConfig, readCachedRemoteConfig, sanitizeRemoteConfig } from './config';
import { isValidIdentity, loadOrCreateIdentity } from './identity';
import { createCloudSave, createReplayEnvelope, isValidCloudSave, pickSave, saveChecksum } from './replay';
import { randomHex, readJson, writeJson } from './storage';
import type {
  CloudClientOptions,
  CloudIdentity,
  CloudRemoteConfig,
  CloudSave,
  LeaderboardAction,
  LeaderboardEntry,
  OutboxEntry,
  SyncSummary,
} from './types';

export interface CloudClient {
  gameId: string;
  identity(): CloudIdentity;
  localSave(): CloudSave | null;
  pendingCount(): number;
  saveLocal(payload: unknown): CloudSave;
  queueScore(input: { seed: number; score: number; actions: readonly LeaderboardAction[] }): LeaderboardEntry;
  sync(): Promise<SyncSummary>;
  remoteConfig(fallback?: CloudRemoteConfig): Promise<CloudRemoteConfig>;
}

/**
 * Local-first optional cloud client. Every mutation is written locally and queued
 * before any network call; offline use never blocks the game.
 */
export function createCloudClient(options: CloudClientOptions): CloudClient {
  const { gameId, transport, store } = options;
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? randomHex;
  const identity = loadOrCreateIdentity(store, { now, random });

  const saveKey = `games:cloud:${gameId}:local-save`;
  const outboxKey = `games:cloud:${gameId}:outbox`;

  const readOutbox = (): OutboxEntry[] => {
    const raw = readJson<OutboxEntry[]>(store, outboxKey, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((e) => e && typeof e.id === 'string' && (e.kind === 'save' || e.kind === 'score'));
  };
  const writeOutbox = (entries: OutboxEntry[]): void => writeJson(store, outboxKey, entries);

  const currentIdentity = (): CloudIdentity => {
    const stored = readJson<CloudIdentity | null>(store, 'games:cloud:identity', null);
    if (stored && isValidIdentity(stored)) return stored;
    writeJson(store, 'games:cloud:identity', identity);
    return identity;
  };

  const localSave = (): CloudSave | null => {
    const raw = readJson<CloudSave | null>(store, saveKey, null);
    return raw && isValidCloudSave(raw) ? raw : null;
  };

  const saveLocal = (payload: unknown): CloudSave => {
    const prev = localSave();
    const revision = (prev?.revision ?? 0) + 1;
    const save = createCloudSave(gameId, currentIdentity().playerId, revision, now(), payload);
    writeJson(store, saveKey, save);
    const outbox = readOutbox().filter((e) => e.kind !== 'save');
    outbox.push({ id: `save_${save.revision}_${random(4)}`, kind: 'save', createdAt: save.updatedAt, attempts: 0, save });
    writeOutbox(outbox);
    return save;
  };

  const queueScore = (input: { seed: number; score: number; actions: readonly LeaderboardAction[] }): LeaderboardEntry => {
    const createdAt = now();
    const id = currentIdentity();
    const envelope = createReplayEnvelope({
      gameId,
      playerId: id.playerId,
      seed: input.seed,
      score: input.score,
      actions: input.actions,
      createdAt,
    });
    const entry: LeaderboardEntry = { ...envelope, id: `score_${createdAt}_${random(4)}` };
    const outbox = readOutbox();
    outbox.push({ id: entry.id, kind: 'score', createdAt, attempts: 0, score: entry });
    writeOutbox(outbox);
    return entry;
  };

  const sync = async (): Promise<SyncSummary> => {
    let outbox = readOutbox();
    let uploaded = 0;
    let local = localSave();
    if (!local) {
      local = createCloudSave(gameId, currentIdentity().playerId, 0, now(), null);
      if (local.revision === 0) local = { ...local, revision: 1 };
      writeJson(store, saveKey, local);
    }
    const pendingSave = [...outbox].reverse().find((e) => e.kind === 'save')?.save ?? null;
    try {
      const remoteRaw = await transport.fetchSave(gameId, currentIdentity().playerId);
      const remote = remoteRaw && isValidCloudSave(remoteRaw) ? remoteRaw : null;
      const winner = pickSave({ ...local, checksum: saveChecksum(local.payload) }, remote);
      const shouldPush = pendingSave !== null && winner.checksum === pendingSave.checksum && winner.updatedAt === pendingSave.updatedAt;
      if (shouldPush) {
        const pushed = await transport.pushSave(pendingSave);
        if (!isValidCloudSave(pushed)) throw new Error('invalid save returned by server');
        local = pushed;
        writeJson(store, saveKey, pushed);
        outbox = outbox.filter((e) => e.kind !== 'save');
        writeOutbox(outbox);
        uploaded++;
      } else if (remote) {
        // Remote wins: adopt it and drop stale local save entries.
        local = remote;
        writeJson(store, saveKey, remote);
        outbox = outbox.filter((e) => e.kind !== 'save');
        writeOutbox(outbox);
      } else {
        // No remote and nothing pending: local stays as-is.
        outbox = outbox.filter((e) => e.kind !== 'save');
        writeOutbox(outbox);
      }
    } catch (error) {
      return { ok: false, uploaded, pending: outbox.length, save: local, error: error instanceof Error ? error.message : String(error) };
    }

    const remaining: OutboxEntry[] = [];
    for (const entry of outbox) {
      if (entry.kind === 'save') continue;
      if (entry.kind === 'score' && entry.score) {
        try {
          const res = await transport.submitScore(entry.score);
          if (res.accepted) uploaded++;
          else remaining.push({ ...entry, attempts: entry.attempts + 1 });
        } catch (error) {
          remaining.push({ ...entry, attempts: entry.attempts + 1 });
          writeOutbox(remaining.concat(outbox.slice(outbox.indexOf(entry) + 1)));
          return { ok: false, uploaded, pending: remaining.length, save: local, error: error instanceof Error ? error.message : String(error) };
        }
      }
    }
    writeOutbox(remaining);
    return { ok: remaining.length === 0, uploaded, pending: remaining.length, save: local };
  };

  const remoteConfig = async (fallback: CloudRemoteConfig = DEFAULT_REMOTE_CONFIG): Promise<CloudRemoteConfig> => {
    const base = readCachedRemoteConfig(store, fallback);
    if (!transport.fetchConfig) return base;
    try {
      const raw = await transport.fetchConfig();
      const clean = raw ? sanitizeRemoteConfig(raw, base) : null;
      const next = pickRemoteConfig(base, clean);
      cacheRemoteConfig(store, next);
      return next;
    } catch {
      return base;
    }
  };

  return {
    gameId,
    identity: currentIdentity,
    localSave,
    pendingCount: () => readOutbox().length,
    saveLocal,
    queueScore,
    sync,
    remoteConfig,
  };
}