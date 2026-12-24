import { describe, expect, it } from 'vitest';
import {
  AudioDirector,
  DEFAULT_DUCK_FACTOR,
  DEFAULT_FADE_MS,
  DEFAULT_MUSIC_PATTERNS,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SYNTH_LIBRARY,
  MAX_CUE_PEAK_GAIN,
  NoopAudioDriver,
  createAudioPrefs,
  createDefaultDriver,
  parseAssetPack,
  type AudioDirectorOptions,
  type AudioDriver,
  type AudioDriverState,
  type AudioPrefsAdapter,
  type AudioVoiceHandle,
  type MusicHandle,
  type MusicPattern,
  type PlaySampleOptions,
  type PlayTonesRequest,
  type StartPatternOptions,
  type VisibilityDocumentLike,
} from '../src/index';

class FakeHandle implements MusicHandle {
  stoppedWith: number | null = null;
  volume = 0;
  volumes: Array<{ volume: number; rampMs: number }> = [];
  stop(fadeMs = 0): void {
    if (this.stoppedWith === null) this.stoppedWith = fadeMs;
  }
  setVolume(volume: number, rampMs = 0): void {
    this.volume = volume;
    this.volumes.push({ volume, rampMs });
  }
}

class FakeDriver implements AudioDriver {
  readonly name = 'fake';
  time = 0;
  private _state: AudioDriverState = 'uninitialized';
  unlocks = 0;
  suspends = 0;
  resumes = 0;
  disposed = 0;
  tones: PlayTonesRequest[] = [];
  patterns: Array<{ pattern: MusicPattern; opts: StartPatternOptions; handle: FakeHandle }> = [];
  samples: Array<{ url: string; opts: PlaySampleOptions; handle: FakeHandle }> = [];
  handles: FakeHandle[] = [];
  voiceHandles: FakeHandle[] = [];
  failSamples = false;
  failPatterns = false;

  now(): number {
    return this.time;
  }
  state(): AudioDriverState {
    return this._state;
  }
  unlock(): void {
    this.unlocks++;
    this._state = 'running';
  }
  suspend(): void {
    this.suspends++;
    this._state = 'suspended';
  }
  resume(): void {
    this.resumes++;
    this._state = 'running';
  }
  playTones(req: PlayTonesRequest): AudioVoiceHandle {
    this.tones.push(req);
    const handle = new FakeHandle();
    this.handles.push(handle);
    this.voiceHandles.push(handle);
    return handle;
  }
  startPattern(pattern: MusicPattern, opts: StartPatternOptions): MusicHandle | null {
    const handle = new FakeHandle();
    this.patterns.push({ pattern, opts, handle });
    this.handles.push(handle);
    if (this.failPatterns) return null;
    return handle;
  }
  playSample(url: string, opts: PlaySampleOptions): MusicHandle | null {
    const handle = new FakeHandle();
    this.samples.push({ url, opts, handle });
    this.handles.push(handle);
    return this.failSamples ? null : handle;
  }
  dispose(): void {
    this.disposed++;
  }
}

class FakePrefs implements AudioPrefsAdapter {
  stored: boolean | null;
  saves: boolean[] = [];
  constructor(initial: boolean | null = null) {
    this.stored = initial;
  }
  loadMuted(): boolean | null {
    return this.stored;
  }
  saveMuted(muted: boolean): void {
    this.stored = muted;
    this.saves.push(muted);
  }
}

class FakeDoc implements VisibilityDocumentLike {
  hidden = false;
  visibilityState = 'visible';
  private readonly listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, listener: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  count(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
  dispatch(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.visibilityState = hidden ? 'hidden' : 'visible';
    this.dispatch('visibilitychange');
  }
}

function setup(opts: AudioDirectorOptions = {}) {
  const driver = new FakeDriver();
  const director = new AudioDirector({ driver, autoLifecycle: false, ...opts });
  return { driver, director };
}

describe('AudioDirector · unlock & gating', () => {
  it('never plays SFX or BGM before the first user gesture', () => {
    const { driver, director } = setup({ music: 'calm' });
    expect(director.isUnlocked).toBe(false);
    expect(director.play('click')).toBe(false);
    expect(director.playMusic('pulse')).toBe(true);
    expect(driver.tones).toHaveLength(0);
    expect(driver.patterns).toHaveLength(0);
    expect(director.currentMusic).toBeNull();
    expect(director.wantedTrack).toBe('pulse');
  });

  it('unlock() is idempotent, starts the desired track and enables SFX', () => {
    const { driver, director } = setup({ music: 'calm' });
    director.unlock();
    director.unlock();
    expect(driver.unlocks).toBe(1);
    expect(director.isUnlocked).toBe(true);
    expect(driver.patterns).toHaveLength(1);
    expect(driver.patterns[0]?.pattern.id).toBe('calm');
    expect(director.play('click')).toBe(true);
    expect(driver.tones).toHaveLength(1);
  });

  it('is silent on unsupported devices (Noop driver) but never throws', () => {
    const noop = new NoopAudioDriver();
    const director = new AudioDirector({ driver: noop, autoLifecycle: false, music: 'calm' });
    expect(director.play('click')).toBe(false);
    expect(() => director.unlock()).not.toThrow();
    expect(director.play('click')).toBe(false);
    expect(director.currentMusic).toBeNull();
    expect(director.playMusic('pulse')).toBe(true);
    expect(() => director.duck(true)).not.toThrow();
    expect(() => director.dispose()).not.toThrow();
  });

  it('createDefaultDriver falls back to Noop outside the browser', () => {
    expect(createDefaultDriver().name).toBe('noop');
  });
});

describe('AudioDirector · SFX cues & pool', () => {
  it('plays a named cue with semitone, delay and gain adjustments', () => {
    const { driver, director } = setup();
    director.unlock();
    const ok = director.play('merge', { semitone: 12, gain: 0.5, delay: 0.1 });
    expect(ok).toBe(true);
    const req = driver.tones[0] as PlayTonesRequest;
    expect(req.volume).toBe(0.9);
    expect(req.when).toBe(0);
    expect(req.tones).toHaveLength(2);
    expect(req.tones[0]?.freq).toBeCloseTo(840, 5);
    expect(req.tones[0]?.slideTo).toBeUndefined();
    expect(req.tones[0]?.delay).toBeCloseTo(0.1, 5);
    expect(req.tones[0]?.gain).toBeCloseTo((DEFAULT_SYNTH_LIBRARY.merge?.[0]?.gain ?? 0) * 0.5, 6);
    expect(req.tones[1]?.delay).toBeCloseTo(0.145, 5);
  });

  it('clamps cue peak gain to the safety cap even with huge multipliers', () => {
    const { driver, director } = setup({
      library: { loud: [{ freq: 440, durMs: 80, gain: 0.9 }] },
    });
    director.unlock();
    director.play('loud', { gain: 100 });
    const tone = driver.tones[0]?.tones[0];
    expect(tone?.gain).toBe(MAX_CUE_PEAK_GAIN);
    expect(MAX_CUE_PEAK_GAIN).toBeLessThanOrEqual(0.1);
  });

  it('rejects unknown cues', () => {
    const { driver, director } = setup();
    director.unlock();
    expect(director.play('does-not-exist')).toBe(false);
    expect(driver.tones).toHaveLength(0);
  });

  it('caps concurrent voices and steals the oldest when the pool is full', () => {
    const { driver, director } = setup({ maxSfx: 3 });
    director.unlock();
    for (let i = 0; i < 5; i++) {
      expect(director.play('hit')).toBe(true);
    }
    expect(driver.tones).toHaveLength(5);
    expect(director.activeSfxCount).toBe(3);
    // first two voices were stolen with a short fade
    expect(driver.voiceHandles[0]?.stoppedWith).toBe(0.012);
    expect(driver.voiceHandles[1]?.stoppedWith).toBe(0.012);
    expect(driver.voiceHandles[2]?.stoppedWith).toBeNull();
    expect(driver.voiceHandles[4]?.stoppedWith).toBeNull();
  });

  it('prunes finished voices before applying the cap', () => {
    const { driver, director } = setup({ maxSfx: 2 });
    director.unlock();
    director.play('click'); // ends at ~0.04
    director.play('click');
    driver.time = 2;
    director.play('click');
    expect(driver.voiceHandles[0]?.stoppedWith).toBeNull();
    expect(driver.voiceHandles[1]?.stoppedWith).toBeNull();
    expect(director.activeSfxCount).toBe(1);
  });

  it('playTone clamps frequency and gain and shares the SFX pool', () => {
    const { driver, director } = setup({ maxSfx: 1 });
    director.unlock();
    expect(director.playTone(5, 100, { type: 'sine', gain: 0.5 })).toBe(true);
    expect(director.playTone(999999, 10, { slideTo: 1 })).toBe(true);
    const first = driver.tones[0]?.tones[0];
    expect(first?.freq).toBe(20);
    expect(first?.gain).toBe(MAX_CUE_PEAK_GAIN);
    expect(first?.type).toBe('sine');
    expect(driver.voiceHandles[0]?.stoppedWith).toBe(0.012);
    const second = driver.tones[1]?.tones[0];
    expect(second?.freq).toBe(12000);
    expect(second?.slideTo).toBe(20);
  });

  it('merges a custom library and custom BGM patterns over the defaults', () => {
    const { driver, director } = setup({
      library: { custom: [{ freq: 330, durMs: 40, gain: 0.03 }] },
      patterns: { custom: { id: 'custom', lengthMs: 1000, notes: [{ freq: 220, durMs: 100, offsetMs: 0 }] } },
    });
    director.unlock();
    expect(director.play('custom')).toBe(true);
    expect(director.play('click')).toBe(true); // defaults still available
    expect(director.playMusic('custom')).toBe(true);
    expect(driver.patterns[0]?.pattern.id).toBe('custom');
    expect(director.playMusic('nope')).toBe(false);
  });
});

describe('AudioDirector · mute & persistence', () => {
  it('loads muted state from prefs and lets an explicit muted option override it', () => {
    const prefs = new FakePrefs(true);
    const { director: fromPrefs } = setup({ prefs });
    expect(fromPrefs.muted).toBe(true);
    const { director: explicit } = setup({ prefs, muted: false });
    expect(explicit.muted).toBe(false);
  });

  it('muting stops active SFX/music, blocks play, persists and notifies', () => {
    const prefs = new FakePrefs(false);
    const events: boolean[] = [];
    const { driver, director } = setup({
      prefs,
      music: 'calm',
      onMuteChange: (m) => events.push(m),
    });
    director.unlock();
    director.play('click');
    director.setMuted(true);
    expect(director.muted).toBe(true);
    expect(prefs.stored).toBe(true);
    expect(events).toEqual([true]);
    expect(driver.voiceHandles[0]?.stoppedWith).toBe(0.02);
    expect(driver.patterns[0]?.handle.stoppedWith).toBe(0.06);
    expect(director.currentMusic).toBeNull();
    expect(director.play('click')).toBe(false);
    expect(driver.tones).toHaveLength(1);

    director.muted = false; // legacy setter
    expect(prefs.stored).toBe(false);
    expect(events).toEqual([true, false]);
    expect(driver.patterns).toHaveLength(2); // BGM restored
    expect(director.play('click')).toBe(true);
  });

  it('silent sync and repeated values do not save or notify', () => {
    const prefs = new FakePrefs(false);
    const events: boolean[] = [];
    const { director } = setup({ prefs, onMuteChange: (m) => events.push(m) });
    director.setMuted(false);
    director.setMuted(true, { silent: true });
    expect(prefs.saves).toEqual([]);
    expect(events).toEqual([]);
    expect(director.muted).toBe(true);
    director.setMuted(true);
    expect(prefs.saves).toEqual([]);
  });

  it('adapter createAudioPrefs round-trips "1"/"0" and tolerates broken storage', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    const prefs = createAudioPrefs(storage, 'games:x');
    expect(prefs.loadMuted()).toBeNull();
    prefs.saveMuted(true);
    expect(map.get('games:x')).toBe('1');
    expect(prefs.loadMuted()).toBe(true);
    prefs.saveMuted(false);
    expect(prefs.loadMuted()).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const safe = createAudioPrefs(broken);
    expect(safe.loadMuted()).toBeNull();
    expect(() => safe.saveMuted(true)).not.toThrow();
  });
});

describe('AudioDirector · BGM crossfade, duck & lifecycle', () => {
  it('starts desired BGM after unlock with fade-in target volume', () => {
    const { driver, director } = setup({ music: 'calm', fadeMs: 300 });
    director.unlock();
    expect(driver.patterns).toHaveLength(1);
    const entry = driver.patterns[0]!;
    expect(entry.opts.volume).toBe(0);
    expect(entry.handle.volumes[0]).toEqual({ volume: DEFAULT_MUSIC_VOLUME, rampMs: 300 });
  });

  it('crossfades to another track: new fades in, old is stopped with the same fade', () => {
    const { driver, director } = setup({ music: 'calm', fadeMs: 300 });
    director.unlock();
    const first = driver.patterns[0]!.handle;
    expect(director.playMusic('pulse')).toBe(true);
    expect(driver.patterns).toHaveLength(2);
    const second = driver.patterns[1]!.handle;
    expect(second.volumes[0]).toEqual({ volume: DEFAULT_MUSIC_VOLUME, rampMs: 300 });
    expect(first.stoppedWith).toBe(300);
    expect(director.currentMusic).toBe('pulse');
    // same track is a no-op
    expect(director.playMusic('pulse')).toBe(true);
    expect(driver.patterns).toHaveLength(2);
  });

  it('playMusic(null) fades out and remembers later requests while muted', () => {
    const { driver, director } = setup({ music: 'calm', fadeMs: 200 });
    director.unlock();
    const first = driver.patterns[0]!.handle;
    director.setMuted(true);
    expect(first.stoppedWith).toBe(0.06);
    expect(director.playMusic('pulse')).toBe(true);
    expect(driver.patterns).toHaveLength(1); // still muted
    director.setMuted(false);
    expect(driver.patterns[1]?.pattern.id).toBe('pulse');
    expect(director.playMusic(null)).toBe(true);
    expect(driver.patterns[1]?.handle.stoppedWith).toBe(200);
    expect(director.currentMusic).toBeNull();
  });

  it('duck lowers only the music target and ramps back on unduck', () => {
    const { driver, director } = setup({ music: 'calm', duckFadeMs: 120 });
    director.unlock();
    const handle = driver.patterns[0]!.handle;
    director.duck(true);
    director.duck(true);
    expect(handle.volumes[1]).toEqual({
      volume: DEFAULT_MUSIC_VOLUME * DEFAULT_DUCK_FACTOR,
      rampMs: 120,
    });
    director.duck(false);
    expect(handle.volumes[2]).toEqual({ volume: DEFAULT_MUSIC_VOLUME, rampMs: 120 });
    expect(handle.volumes).toHaveLength(3);
  });

  it('lifecycle: visibilitychange/pagehide suspend & resume without losing the track', () => {
    const doc = new FakeDoc();
    const { driver, director } = setup({ music: 'calm', lifecycleDoc: doc });
    director.unlock();
    const handle = driver.patterns[0]!.handle;
    director.play('click');
    doc.setHidden(true);
    expect(director.isSuspended).toBe(true);
    expect(driver.suspends).toBe(1);
    expect(driver.voiceHandles[0]?.stoppedWith).toBe(0.012); // SFX stopped on hide
    expect(director.play('click')).toBe(false);
    doc.setHidden(false);
    expect(director.isSuspended).toBe(false);
    expect(driver.resumes).toBe(1);
    expect(director.play('click')).toBe(true);
    expect(director.currentMusic).toBe('calm');
    expect(handle.stoppedWith).toBeNull();

    doc.dispatch('pagehide');
    expect(driver.suspends).toBe(2);
    doc.dispatch('pageshow');
    expect(driver.resumes).toBe(2);
  });

  it('pause reasons are reference-counted and start hidden docs paused', () => {
    const doc = new FakeDoc();
    doc.setHidden(true);
    const { driver, director } = setup({ music: 'calm', lifecycleDoc: doc });
    expect(director.isSuspended).toBe(true);
    expect(driver.suspends).toBe(1);
    director.unlock();
    expect(driver.patterns).toHaveLength(0);
    director.resume('pagehide'); // not held — ignored
    expect(director.isSuspended).toBe(true);
    director.pause('manual');
    doc.setHidden(false); // releases only 'hidden'
    expect(director.isSuspended).toBe(true);
    expect(driver.resumes).toBe(0);
    director.resume('manual');
    expect(director.isSuspended).toBe(false);
    expect(driver.resumes).toBe(1);
    expect(driver.patterns).toHaveLength(1);
  });

  it('detach (dispose) removes lifecycle listeners', () => {
    const doc = new FakeDoc();
    const { driver, director } = setup({ music: 'calm', lifecycleDoc: doc });
    expect(doc.count('visibilitychange')).toBe(1);
    director.dispose();
    expect(doc.count('visibilitychange')).toBe(0);
    expect(doc.count('pagehide')).toBe(0);
    expect(doc.count('pageshow')).toBe(0);
    expect(driver.disposed).toBe(1);
    expect(director.play('click')).toBe(false);
  });
});

describe('AudioDirector · asset packs', () => {
  it('parseAssetPack validates shapes and strips unsafe URL schemes', () => {
    expect(parseAssetPack(null)).toBeNull();
    expect(parseAssetPack([])).toBeNull();
    expect(parseAssetPack({})).toBeNull();
    const pack = parseAssetPack({
      name: 'my-pack',
      license: 'CC0',
      cues: { click: 'https://cdn.example.com/click.mp3', bad: 'javascript:alert(1)', empty: '' },
      music: { calm: './audio/calm.ogg', bad: 'data:text/html,evil' },
    });
    expect(pack?.name).toBe('my-pack');
    expect(pack?.cues).toEqual({ click: 'https://cdn.example.com/click.mp3' });
    expect(pack?.music).toEqual({ calm: './audio/calm.ogg' });
  });

  it('uses pack assets when available and falls back to synth cues/patterns when they fail', () => {
    const { driver, director } = setup({
      music: 'calm',
      assetPack: {
        cues: { click: 'https://cdn.example.com/click.mp3' },
        music: { calm: 'https://cdn.example.com/calm.mp3' },
      },
    });
    director.unlock();
    expect(driver.samples[0]?.url).toBe('https://cdn.example.com/calm.mp3');
    expect(driver.samples[0]?.opts.loop).toBe(true);
    expect(director.currentMusic).toBe('calm');
    expect(director.play('click')).toBe(true);
    expect(driver.samples[1]?.url).toBe('https://cdn.example.com/click.mp3');
    expect(driver.samples[1]?.opts.loop).toBe(false);
    expect(driver.tones).toHaveLength(0);
    // a synth cue still works normally
    expect(director.play('select')).toBe(true);
    expect(driver.tones).toHaveLength(1);
  });

  it('falls back to synth when sample playback returns null', () => {
    const { driver, director } = setup({
      music: 'pulse',
      assetPack: {
        cues: { click: 'https://cdn.example.com/missing.mp3' },
        music: { pulse: 'https://cdn.example.com/missing.mp3' },
      },
    });
    driver.failSamples = true;
    director.unlock();
    expect(driver.patterns[0]?.pattern.id).toBe('pulse');
    expect(director.play('click')).toBe(true);
    expect(driver.tones).toHaveLength(1);
  });
});

describe('AudioDirector · defaults', () => {
  it('ships the core semantic cue set and four quiet BGM loops', () => {
    for (const cue of ['click', 'select', 'hit', 'combo', 'success', 'fail', 'record', 'merge', 'spawn', 'tick', 'bomb']) {
      expect(DEFAULT_SYNTH_LIBRARY[cue]?.length ?? 0).toBeGreaterThan(0);
    }
    for (const tones of Object.values(DEFAULT_SYNTH_LIBRARY)) {
      for (const tone of tones) expect(tone.gain ?? 0).toBeLessThanOrEqual(MAX_CUE_PEAK_GAIN);
    }
    for (const id of ['calm', 'pulse', 'upbeat', 'drive']) {
      const pattern = DEFAULT_MUSIC_PATTERNS[id];
      expect(pattern, id).toBeDefined();
      expect(pattern!.id).toBe(id);
      expect(pattern!.lengthMs).toBeGreaterThanOrEqual(4000);
      expect(pattern!.notes.length).toBeGreaterThanOrEqual(16);
      for (const note of pattern!.notes) {
        expect(note.gain ?? 0).toBeLessThanOrEqual(MAX_CUE_PEAK_GAIN);
        expect(note.offsetMs ?? 0).toBeGreaterThanOrEqual(0);
        expect((note.offsetMs ?? 0) + note.durMs).toBeLessThanOrEqual(pattern!.lengthMs);
      }
    }
    const { driver, director } = setup({ music: 'calm' });
    director.unlock();
    expect(driver.patterns[0]?.pattern.lengthMs).toBeGreaterThanOrEqual(4000);
    expect(DEFAULT_FADE_MS).toBeGreaterThan(0);
    expect(DEFAULT_MUSIC_VOLUME).toBeLessThanOrEqual(0.6);
  });
});