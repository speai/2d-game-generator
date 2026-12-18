import type { KeyValueStore } from './storage';

export interface CloudIdentity {
  playerId: string;
  token: string;
  createdAt: number;
  displayName?: string;
}

export interface CloudSave<T = unknown> {
  gameId: string;
  playerId: string;
  revision: number;
  updatedAt: number;
  checksum: string;
  payload: T;
}

export type LeaderboardAction = string | number | boolean;

export interface ReplayEnvelope {
  gameId: string;
  playerId: string;
  seed: number;
  score: number;
  actions: LeaderboardAction[];
  createdAt: number;
  proof: string;
}

export interface LeaderboardEntry extends ReplayEnvelope {
  id: string;
}

export interface CloudRemoteConfig {
  revision: number;
  updatedAt: number;
  notice: string;
  disabledTemplates: string[];
  flags: Record<string, boolean>;
}

export interface OutboxEntry {
  id: string;
  kind: 'save' | 'score';
  createdAt: number;
  attempts: number;
  save?: CloudSave;
  score?: LeaderboardEntry;
}

export type VersionTuple = `${number}.${number}.${number}`;

/** Optional transport. Any rejected promise is treated as an offline/retryable failure. */
export interface CloudTransport {
  fetchSave(gameId: string, playerId: string): Promise<CloudSave | null>;
  pushSave(save: CloudSave): Promise<CloudSave>;
  submitScore(entry: LeaderboardEntry): Promise<{ accepted: boolean; rank?: number }>;
  fetchConfig?(): Promise<CloudRemoteConfig | null>;
}

export interface SyncSummary {
  ok: boolean;
  uploaded: number;
  pending: number;
  save: CloudSave;
  error?: string;
}

export interface CloudClientOptions {
  gameId: string;
  transport: CloudTransport;
  store: KeyValueStore;
  now?: () => number;
  random?: (bytes: number) => string;
  clientVersion?: VersionTuple;
}

export type { KeyValueStore };