import { describe, expect, it } from 'vitest';
import { MemoryStorage, SaveStore, type Migration } from '../src/save';

describe('SaveStore', () => {
  it('saves and loads a slot', () => {
    const store = new SaveStore(new MemoryStorage());
    store.save('slot', { score: 42, name: 'ada' });
    expect(store.has('slot')).toBe(true);
    expect(store.load('slot', { score: 0, name: '' })).toEqual({ score: 42, name: 'ada' });
  });

  it('returns the fallback when the slot is missing or corrupted', () => {
    const adapter = new MemoryStorage();
    const store = new SaveStore(adapter);
    expect(store.load('missing', { ok: false })).toEqual({ ok: false });

    adapter.setItem('broken', '{not json');
    expect(store.load('broken', { ok: false })).toEqual({ ok: false });

    adapter.setItem('weird', JSON.stringify({ hello: 'world' }));
    expect(store.load('weird', { ok: false })).toEqual({ ok: false });
  });

  it('migrates old saves step by step', () => {
    const adapter = new MemoryStorage();
    // v1 data written by an older build
    adapter.setItem('slot', JSON.stringify({ v: 1, savedAt: 1, data: { gold: 10 } }));

    const migrations: Migration[] = [
      { to: 2, migrate: (d) => ({ ...(d as object), gems: 0 }) },
      { to: 3, migrate: (d) => ({ ...(d as object), gold: (d as { gold: number }).gold * 2 }) },
    ];
    const store = new SaveStore(adapter, migrations);
    expect(store.load('slot', { gold: 0, gems: 0 })).toEqual({ gold: 20, gems: 0 });
  });

  it('does not overwrite saves written by a newer build', () => {
    const adapter = new MemoryStorage();
    adapter.setItem('slot', JSON.stringify({ v: 9, savedAt: 1, data: { x: 1 } }));
    const store = new SaveStore(adapter);
    expect(store.load('slot', { x: 0 })).toEqual({ x: 0 });
    // raw data is left untouched for the newer build
    expect(adapter.getItem('slot')).toContain('"v":9');
  });

  it('removes slots', () => {
    const store = new SaveStore(new MemoryStorage());
    store.save('a', 1);
    store.remove('a');
    expect(store.has('a')).toBe(false);
  });
});