import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REMOTE_CONFIG,
  IDENTITY_KEY,
  REMOTE_CONFIG_KEY,
  cacheRemoteConfig,
  createAnonymousIdentity,
  createCloudClient,
  createCloudSave,
  createMemoryStore,
  createReplayEnvelope,
  isTemplateDisabled,
  isValidCloudSave,
  isValidIdentity,
  loadOrCreateIdentity,
  pickRemoteConfig,
  pickSave,
  readCachedRemoteConfig,
  readJson,
  replayProof,
  resetIdentity,
  sanitizeRemoteConfig,
  saveChecksum,
  verifyReplayEnvelope,
  writeJson,
  type CloudRemoteConfig,
  type CloudSave,
  type CloudTransport,
} from '../src';

function mkTransport() {
  const saves = new Map<string, CloudSave>();
  const scores: { gameId: string; score: number }[] = [];
  const state = {
    offline: false,
    acceptScore: true,
    invalidPush: false,
    config: null as CloudRemoteConfig | null,
    pushes: 0,
  };
  const transport: CloudTransport = {
    async fetchSave(gameId, playerId) {
      if (state.offline) throw new Error('offline');
      return saves.get(`${gameId}:${playerId}`) ?? null;
    },
    async pushSave(save) {
      if (state.offline) throw new Error('offline');
      state.pushes++;
      if (state.invalidPush) return { ...save, checksum: 'tampered' };
      const stored = { ...save, revision: save.revision + 1 };
      saves.set(`${save.gameId}:${save.playerId}`, stored);
      return stored;
    },
    async submitScore(entry) {
      if (state.offline) throw new Error('offline');
      if (!state.acceptScore) return { accepted: false };
      scores.push({ gameId: entry.gameId, score: entry.score });
      return { accepted: true, rank: 1 };
    },
    async fetchConfig() {
      if (state.offline) throw new Error('offline');
      return state.config;
    },
  };
  return { transport, saves, scores, state };
}

describe('@games/cloud identity & storage', () => {
  it('creates a valid anonymous identity with no personal data', () => {
    const id = createAnonymousIdentity({ now: () => 1234, random: (n) => (n === 8 ? 'aabbccdd' : '00112233445566778899aabbccddeeff') });
    expect(id).toEqual({ playerId: 'anon_aabbccdd', token: '00112233445566778899aabbccddeeff', createdAt: 1234 });
    expect(isValidIdentity(id)).toBe(true);
  });

  it('persists and reloads identity, rejects malformed stored values, and resets locally', () => {
    const store = createMemoryStore();
    const opts = { now: () => 7, random: (n: number) => (n === 8 ? '12345678' : 'abcdefabcdefabcdefabcdefabcdefab') };
    const first = loadOrCreateIdentity(store, opts);
    expect(loadOrCreateIdentity(store, opts)).toEqual(first);
    store.setItem(IDENTITY_KEY, JSON.stringify({ playerId: 'bad' }));
    const recreated = loadOrCreateIdentity(store, opts);
    expect(recreated.playerId).toBe('anon_12345678');
    resetIdentity(store);
    expect(store.getItem(IDENTITY_KEY)).toBeNull();
  });

  it('treats corrupt JSON as missing instead of throwing', () => {
    const store = createMemoryStore({ broken: '{oops' });
    expect(readJson(store, 'broken', { ok: true })).toEqual({ ok: true });
    writeJson(store, 'good', { a: 1 });
    expect(readJson(store, 'good', null)).toEqual({ a: 1 });
  });
});

describe('@games/cloud saves & conflict resolution', () => {
  it('validates save checksums and rejects tampered payloads', () => {
    const save = createCloudSave('demo', 'anon_x', 1, 100, { score: 10 });
    expect(save.checksum).toBe(saveChecksum({ score: 10 }));
    expect(isValidCloudSave(save)).toBe(true);
    expect(isValidCloudSave({ ...save, payload: { score: 999 } })).toBe(false);
    expect(isValidCloudSave({ ...save, revision: 0 })).toBe(false);
  });

  it('picks the newer save deterministically with revision/checksum tie-breaks', () => {
    const a = createCloudSave('demo', 'p', 1, 100, { v: 'a' });
    const b = createCloudSave('demo', 'p', 1, 200, { v: 'b' });
    expect(pickSave(a, b).payload).toEqual({ v: 'b' });
    expect(pickSave(b, a).payload).toEqual({ v: 'b' });
    const c = createCloudSave('demo', 'p', 2, 200, { v: 'c' });
    expect(pickSave(b, c).payload).toEqual({ v: 'c' });
    expect(pickSave(a, null)).toBe(a);
    const d1 = createCloudSave('demo', 'p', 2, 200, { v: 'd1' });
    const d2 = createCloudSave('demo', 'p', 2, 200, { v: 'd2' });
    const winner = pickSave(d1, d2);
    const winnerReverse = pickSave(d2, d1);
    expect(winner.checksum).toBe(winnerReverse.checksum);
  });

  it('saves locally first and survives offline sync without losing the outbox', async () => {
    const { transport, state } = mkTransport();
    const store = createMemoryStore();
    const client = createCloudClient({ gameId: 'demo', transport, store, now: () => 500, random: (n) => (n === 8 ? '11112222' : 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') });
    const local = client.saveLocal({ level: 2 });
    expect(local.revision).toBe(1);
    expect(client.pendingCount()).toBe(1);
    state.offline = true;
    const res = await client.sync();
    expect(res.ok).toBe(false);
    expect(res.pending).toBe(1);
    expect(res.save.payload).toEqual({ level: 2 });
    expect(client.localSave()?.payload).toEqual({ level: 2 });
    state.offline = false;
    const res2 = await client.sync();
    expect(res2.ok).toBe(true);
    expect(res2.uploaded).toBe(1);
    expect(res2.pending).toBe(0);
    expect(res2.save.revision).toBe(2);
    expect(client.pendingCount()).toBe(0);
  });

  it('adopts a newer remote save instead of overwriting it', async () => {
    const { transport, saves, state } = mkTransport();
    const store = createMemoryStore();
    const client = createCloudClient({ gameId: 'demo', transport, store, now: () => 100, random: () => 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' });
    const id = client.identity();
    saves.set(`demo:${id.playerId}`, createCloudSave('demo', id.playerId, 5, 900, { level: 9 }));
    client.saveLocal({ level: 1 });
    const res = await client.sync();
    expect(res.ok).toBe(true);
    expect(state.pushes).toBe(0);
    expect(res.save.payload).toEqual({ level: 9 });
    expect(client.localSave()?.payload).toEqual({ level: 9 });
    expect(client.pendingCount()).toBe(0);
  });

  it('keeps the pending save when the server returns an invalid checksum', async () => {
    const { transport, state } = mkTransport();
    state.invalidPush = true;
    const client = createCloudClient({ gameId: 'demo', transport, store: createMemoryStore(), now: () => 10, random: () => 'cccccccccccccccccccccccccccccccc' });
    client.saveLocal({ n: 1 });
    const res = await client.sync();
    expect(res.ok).toBe(false);
    expect(res.pending).toBe(1);
    expect(res.error).toContain('invalid save');
  });

  it('queues leaderboard scores with replay proof and retries rejected submissions', async () => {
    const { transport, scores, state } = mkTransport();
    state.acceptScore = false;
    let tick = 1000;
    const client = createCloudClient({ gameId: 'demo', transport, store: createMemoryStore(), now: () => tick++, random: () => 'dddddddddddddddddddddddddddddddd' });
    const entry = client.queueScore({ seed: 42, score: 300, actions: ['left', 2, true] });
    expect(verifyReplayEnvelope(entry)).toBe(true);
    expect(client.pendingCount()).toBe(1);
    const rejected = await client.sync();
    expect(rejected.ok).toBe(false);
    expect(rejected.pending).toBe(1);
    state.acceptScore = true;
    const accepted = await client.sync();
    expect(accepted.ok).toBe(true);
    expect(accepted.uploaded).toBe(1);
    expect(accepted.pending).toBe(0);
    expect(scores).toHaveLength(1);
    expect(scores[0]).toEqual({ gameId: 'demo', score: 300 });
  });
});

describe('@games/cloud replay verification', () => {
  it('produces stable proofs and rejects tampered envelopes', () => {
    const input = { gameId: 'demo', playerId: 'anon_p', seed: 7, score: 120, actions: ['a', 'b'], createdAt: 50 };
    const a = createReplayEnvelope(input);
    const b = createReplayEnvelope(input);
    expect(a.proof).toBe(b.proof);
    expect(a.proof).toBe(replayProof(input));
    expect(verifyReplayEnvelope(a)).toBe(true);
    expect(verifyReplayEnvelope({ ...a, score: 9999 })).toBe(false);
    expect(verifyReplayEnvelope({ ...a, actions: ['a'] })).toBe(false);
    expect(verifyReplayEnvelope({ ...a, score: -1 })).toBe(false);
    expect(verifyReplayEnvelope({ ...a, score: 1.5 })).toBe(false);
    expect(verifyReplayEnvelope({ ...a, actions: new Array(3).fill('x') }, 2)).toBe(false);
  });
});

describe('@games/cloud remote config', () => {
  it('sanitizes untrusted fields while keeping valid whitelist values', () => {
    const fallback: CloudRemoteConfig = { ...DEFAULT_REMOTE_CONFIG, revision: 1, updatedAt: 10, flags: { beta: true } };
    const clean = sanitizeRemoteConfig(
      {
        revision: 3.9,
        updatedAt: 50,
        notice: 'x'.repeat(500),
        disabledTemplates: ['grid-slide', 'grid-slide', 'Bad Id!', 42],
        flags: { beta: false, canary: true, bad: 'yes', 'bad key': true },
      },
      fallback,
    );
    expect(clean.revision).toBe(3);
    expect(clean.notice).toHaveLength(280);
    expect(clean.disabledTemplates).toEqual(['grid-slide']);
    expect(clean.flags).toEqual({ beta: false, canary: true });
    expect(isTemplateDisabled(clean, 'grid-slide')).toBe(true);
    expect(isTemplateDisabled(clean, '2048')).toBe(false);
    expect(sanitizeRemoteConfig(null, fallback)).toEqual(fallback);
  });

  it('ignores older remote revisions and caches the latest accepted config', async () => {
    const oldCfg: CloudRemoteConfig = { revision: 2, updatedAt: 20, notice: 'old', disabledTemplates: [], flags: {} };
    const newCfg: CloudRemoteConfig = { revision: 4, updatedAt: 40, notice: 'new', disabledTemplates: ['arcade-runner'], flags: { experiments: true } };
    const { transport, state } = mkTransport();
    const store = createMemoryStore();
    cacheRemoteConfig(store, oldCfg);
    expect(readCachedRemoteConfig(store)).toEqual(oldCfg);
    state.config = newCfg;
    const client = createCloudClient({ gameId: 'demo', transport, store, now: () => 1 });
    expect((await client.remoteConfig()).notice).toBe('new');
    expect(store.getItem(REMOTE_CONFIG_KEY)).toContain('arcade-runner');
    state.config = { ...oldCfg, notice: 'stale' };
    expect((await client.remoteConfig()).notice).toBe('new');
    state.offline = true;
    expect((await client.remoteConfig()).notice).toBe('new');
    expect(pickRemoteConfig(newCfg, { ...newCfg, revision: 3 })).toBe(newCfg);
  });
});