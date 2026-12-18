import type { CloudRemoteConfig, KeyValueStore } from './types';
import { readJson, writeJson } from './storage';

export const REMOTE_CONFIG_KEY = 'games:cloud:remote-config';
export const DEFAULT_REMOTE_CONFIG: CloudRemoteConfig = {
  revision: 0,
  updatedAt: 0,
  notice: '',
  disabledTemplates: [],
  flags: {},
};

/** Whitelist and validate untrusted remote config; malformed fields fall back safely. */
export function sanitizeRemoteConfig(raw: unknown, fallback: CloudRemoteConfig = DEFAULT_REMOTE_CONFIG): CloudRemoteConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback, disabledTemplates: [...fallback.disabledTemplates], flags: { ...fallback.flags } };
  const r = raw as Partial<CloudRemoteConfig>;
  const revision = typeof r.revision === 'number' && Number.isFinite(r.revision) && r.revision >= 0 ? Math.floor(r.revision) : fallback.revision;
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) && r.updatedAt >= 0 ? r.updatedAt : fallback.updatedAt;
  const notice = typeof r.notice === 'string' ? r.notice.slice(0, 280) : fallback.notice;
  const disabledTemplates = Array.isArray(r.disabledTemplates)
    ? [...new Set(r.disabledTemplates.filter((id): id is string => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id)))]
    : [...fallback.disabledTemplates];
  const flags: Record<string, boolean> = { ...fallback.flags };
  if (r.flags && typeof r.flags === 'object' && !Array.isArray(r.flags)) {
    for (const [key, value] of Object.entries(r.flags)) {
      if (/^[a-zA-Z0-9_.-]{1,40}$/.test(key) && typeof value === 'boolean') flags[key] = value;
    }
  }
  return { revision, updatedAt, notice, disabledTemplates, flags };
}

/** Applies a remote config only when it is newer than the cached/fallback revision. */
export function pickRemoteConfig(fallback: CloudRemoteConfig, remote: CloudRemoteConfig | null): CloudRemoteConfig {
  if (!remote) return fallback;
  if (remote.revision < fallback.revision) return fallback;
  if (remote.revision === fallback.revision && remote.updatedAt < fallback.updatedAt) return fallback;
  return remote;
}

export function readCachedRemoteConfig(store: KeyValueStore, fallback: CloudRemoteConfig = DEFAULT_REMOTE_CONFIG): CloudRemoteConfig {
  const cached = readJson<CloudRemoteConfig | null>(store, REMOTE_CONFIG_KEY, null);
  return sanitizeRemoteConfig(cached, fallback);
}

export function cacheRemoteConfig(store: KeyValueStore, config: CloudRemoteConfig): void {
  writeJson(store, REMOTE_CONFIG_KEY, config);
}

export function isTemplateDisabled(config: CloudRemoteConfig, templateId: string): boolean {
  return config.disabledTemplates.includes(templateId);
}