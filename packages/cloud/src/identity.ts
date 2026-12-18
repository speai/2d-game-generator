import type { CloudIdentity, KeyValueStore } from './types';
import { randomHex, readJson, writeJson } from './storage';

export const IDENTITY_KEY = 'games:cloud:identity';

export interface IdentityOptions {
  now?: () => number;
  random?: (bytes: number) => string;
  displayName?: string;
}

/** Creates an anonymous player identity; no email, phone or password is collected. */
export function createAnonymousIdentity(options: IdentityOptions = {}): CloudIdentity {
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? randomHex;
  const identity: CloudIdentity = {
    playerId: `anon_${random(8)}`,
    token: random(16),
    createdAt: now(),
  };
  if (options.displayName) identity.displayName = options.displayName.slice(0, 24);
  return identity;
}

/** Loads the persisted identity or creates and saves one. */
export function loadOrCreateIdentity(store: KeyValueStore, options: IdentityOptions = {}): CloudIdentity {
  const existing = readJson<CloudIdentity | null>(store, IDENTITY_KEY, null);
  if (existing && isValidIdentity(existing)) return existing;
  const identity = createAnonymousIdentity(options);
  writeJson(store, IDENTITY_KEY, identity);
  return identity;
}

export function isValidIdentity(value: unknown): value is CloudIdentity {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CloudIdentity>;
  return (
    typeof v.playerId === 'string' &&
    v.playerId.startsWith('anon_') &&
    v.playerId.length <= 64 &&
    typeof v.token === 'string' &&
    v.token.length >= 16 &&
    typeof v.createdAt === 'number' &&
    Number.isFinite(v.createdAt) &&
    (v.displayName === undefined || (typeof v.displayName === 'string' && v.displayName.length <= 24))
  );
}

/** Local-only reset; remote data is left untouched for the next account or export. */
export function resetIdentity(store: KeyValueStore): void {
  store.removeItem(IDENTITY_KEY);
}