import {
  DEFAULT_DUCK_FACTOR,
  DEFAULT_DUCK_FADE_MS,
  DEFAULT_FADE_MS,
  DEFAULT_MAX_SFX,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  MAX_CUE_PEAK_GAIN,
  mergeLibrary,
  mergePatterns,
} from './library';
import type {
  AssetPackManifest,
  AudioDriver,
  AudioPrefsAdapter,
  AudioVoiceHandle,
  MusicHandle,
  MusicPattern,
  OscType,
  PlayOptions,
  SynthLibrary,
  ToneSpec,
  VisibilityDocumentLike,
} from './types';
import { createDefaultDriver } from './webaudio';

export interface ToneOptions {
  type?: OscType;
  gain?: number;
  slideTo?: number;
  /** Seconds to wait before playing. */
  delay?: number;
}

export interface AudioDirectorOptions {
  /** Injectable backend; defaults to WebAudio when available, else silent Noop. */
  driver?: AudioDriver;
  /** Initial mute state; when omitted, `prefs.loadMuted()` wins, then false. */
  muted?: boolean;
  /** Optional persistence adapter for the mute preference. */
  prefs?: AudioPrefsAdapter;
  /** Extra or overridden synthesized cues, merged over DEFAULT_SYNTH_LIBRARY. */
  library?: SynthLibrary;
  /** Extra or overridden BGM patterns, merged over DEFAULT_MUSIC_PATTERNS. */
  patterns?: Readonly<Record<string, MusicPattern>>;
  /** Optional asset pack; missing cues/tracks fall back to the synth library. */
  assetPack?: AssetPackManifest | null;
  /** Desired BGM track id ('calm' | 'pulse'); starts on first unlock. */
  music?: string | null;
  /** Hard cap on concurrent SFX voices (oldest is stolen). Default 12. */
  maxSfx?: number;
  /** Master volume used when this director creates its default WebAudio driver. */
  masterVolume?: number;
  /** SFX bus multiplier. Default 0.9. */
  sfxVolume?: number;
  /** BGM bus target volume. Default 0.5. */
  musicVolume?: number;
  /** BGM volume factor while ducked. Default 0.3. */
  duckFactor?: number;
  /** BGM crossfade duration in ms. Default 420. */
  fadeMs?: number;
  /** Duck/unduck ramp in ms. Default 180. */
  duckFadeMs?: number;
  /** Auto-attach visibilitychange/pagehide lifecycle to the page document. Default true. */
  autoLifecycle?: boolean;
  /** Explicit lifecycle document (also used by tests). Takes precedence over autoLifecycle. */
  lifecycleDoc?: VisibilityDocumentLike | null;
  onMuteChange?: (muted: boolean) => void;
  onMusicChange?: (track: string | null) => void;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function clampFreq(value: number): number {
  return clamp(value, 20, 12000);
}

function swallow(result: void | Promise<void> | undefined): void {
  if (result && typeof (result as Promise<void>).then === 'function') {
    void (result as Promise<void>).catch(() => {});
  }
}

/** localStorage-backed mute preference adapter (`'1'` muted, `'0'` unmuted). */
export function createAudioPrefs(storage: Pick<Storage, 'getItem' | 'setItem'>, key = 'games:audio-muted'): AudioPrefsAdapter {
  return {
    loadMuted(): boolean | null {
      try {
        const raw = storage.getItem(key);
        if (raw === '1') return true;
        if (raw === '0') return false;
        return null;
      } catch {
        return null;
      }
    },
    saveMuted(muted: boolean): void {
      try {
        storage.setItem(key, muted ? '1' : '0');
      } catch {
        // private mode / quota — preference simply won't persist
      }
    },
  };
}

/**
 * Central audio orchestrator for every template.
 *
 * - `unlock()` on first user gesture; no sound plays before that.
 * - Mute state persists through an optional prefs adapter.
 * - SFX pool: at most `maxSfx` voices; the oldest is stopped when full, and every
 *   note gain is capped at MAX_CUE_PEAK_GAIN before the driver's limiter.
 * - BGM: one desired track, crossfades between tracks, ducks while modals/prompts
 *   are open, and suspends/resumes with page visibility/pagehide.
 * - Zero-asset by default; an asset pack manifest can override cues/music URLs.
 */
export class AudioDirector {
  readonly driver: AudioDriver;
  /** Hard cap applied to every synthesized note's peak gain. */
  static readonly MAX_PEAK_GAIN = MAX_CUE_PEAK_GAIN;

  private readonly prefs?: AudioPrefsAdapter;
  private readonly library: SynthLibrary;
  private readonly patterns: Readonly<Record<string, MusicPattern>>;
  private readonly assetPack: AssetPackManifest | null;
  private readonly maxSfx: number;
  private readonly sfxVolume: number;
  private readonly musicVolume: number;
  private readonly duckFactor: number;
  private readonly fadeMs: number;
  private readonly duckFadeMs: number;
  private readonly onMuteChange?: (muted: boolean) => void;
  private readonly onMusicChange?: (track: string | null) => void;

  private _muted: boolean;
  private _unlocked = false;
  private _duck = false;
  private wantedMusic: string | null = null;
  private music: { id: string; handle: MusicHandle } | null = null;
  private active: Array<{ handle: AudioVoiceHandle; endsAt: number }> = [];
  private readonly pauseReasons = new Set<string>();
  private detachLifecycleFn: (() => void) | null = null;
  private disposed = false;

  constructor(options: AudioDirectorOptions = {}) {
    this.prefs = options.prefs;
    this.library = mergeLibrary(options.library);
    this.patterns = mergePatterns(options.patterns);
    this.assetPack = options.assetPack ?? null;
    this.maxSfx = Math.max(1, Math.round(options.maxSfx ?? DEFAULT_MAX_SFX));
    this.sfxVolume = clamp(options.sfxVolume ?? DEFAULT_SFX_VOLUME, 0, 1);
    this.musicVolume = clamp(options.musicVolume ?? DEFAULT_MUSIC_VOLUME, 0, 1);
    this.duckFactor = clamp(options.duckFactor ?? DEFAULT_DUCK_FACTOR, 0, 1);
    this.fadeMs = Math.max(0, options.fadeMs ?? DEFAULT_FADE_MS);
    this.duckFadeMs = Math.max(0, options.duckFadeMs ?? DEFAULT_DUCK_FADE_MS);
    this.onMuteChange = options.onMuteChange;
    this.onMusicChange = options.onMusicChange;
    this.driver = options.driver ?? createDefaultDriver(options.masterVolume ?? 0.8);

    const stored = options.muted === undefined ? this.prefs?.loadMuted() ?? null : null;
    this._muted = options.muted ?? stored ?? false;
    if (typeof options.music === 'string' && options.music.trim()) this.wantedMusic = options.music;

    if (options.lifecycleDoc) {
      this.attachLifecycle(options.lifecycleDoc);
    } else if (options.autoLifecycle !== false && typeof document !== 'undefined') {
      this.attachLifecycle(document as unknown as VisibilityDocumentLike);
    }
  }

  // ---------- state ----------

  get muted(): boolean {
    return this._muted;
  }

  /** Legacy-compatible setter (`sfx.muted = true`). */
  set muted(next: boolean) {
    this.setMuted(next);
  }

  get isUnlocked(): boolean {
    return this._unlocked;
  }

  get isDucked(): boolean {
    return this._duck;
  }

  get isSuspended(): boolean {
    return this.pauseReasons.size > 0;
  }

  get activeSfxCount(): number {
    this.pruneActive();
    return this.active.length;
  }

  get currentMusic(): string | null {
    return this.music?.id ?? null;
  }

  get wantedTrack(): string | null {
    return this.wantedMusic;
  }

  private whenReady(): boolean {
    return (
      !this.disposed &&
      this._unlocked &&
      !this._muted &&
      this.pauseReasons.size === 0 &&
      this.driver.state() !== 'unavailable'
    );
  }

  // ---------- unlock & mute ----------

  /** Call from the first user gesture. Idempotent; safe on unsupported devices. */
  unlock(): void {
    if (this.disposed || this._unlocked) return;
    this._unlocked = true;
    try {
      const result = this.driver.unlock();
      swallow(result);
    } catch {
      // audio unavailable — stay silent
    }
    this.syncMusic();
    // Some browsers resolve resume() asynchronously; trying again after it settles is harmless.
    try {
      const result = this.driver.state() === 'suspended' ? this.driver.resume() : undefined;
      swallow(result);
    } catch {
      // ignore
    }
  }

  setMuted(next: boolean, opts: { silent?: boolean } = {}): void {
    if (next === this._muted || this.disposed) return;
    this._muted = next;
    if (!opts.silent) this.prefs?.saveMuted(next);
    if (next) {
      this.stopAllSfx(0.02);
      if (this.music) {
        const old = this.music;
        this.music = null;
        try {
          old.handle.stop(0.06);
        } catch {
          // ignore
        }
      }
    } else {
      this.syncMusic();
    }
    if (!opts.silent) this.onMuteChange?.(next);
  }

  // ---------- SFX ----------

  private pruneActive(): void {
    if (this.active.length === 0) return;
    const now = this.driver.now();
    this.active = this.active.filter((item) => item.endsAt > now);
  }

  private releaseSlot(fadeMs = 0.012): void {
    this.pruneActive();
    while (this.active.length >= this.maxSfx) {
      const oldest = this.active.shift();
      if (!oldest) break;
      try {
        oldest.handle.stop(fadeMs);
      } catch {
        // ignore
      }
    }
  }

  private stopAllSfx(fadeMs = 0.02): void {
    const list = this.active;
    this.active = [];
    for (const item of list) {
      try {
        item.handle.stop(fadeMs);
      } catch {
        // ignore
      }
    }
  }

  private fireTones(tones: readonly ToneSpec[], now: number): boolean {
    this.releaseSlot();
    let endsAt = now;
    for (const tone of tones) {
      endsAt = Math.max(endsAt, now + (tone.delay ?? 0) + Math.max(0.02, tone.durMs / 1000) + 0.04);
    }
    let handle: AudioVoiceHandle;
    try {
      handle = this.driver.playTones({ tones, when: now, volume: this.sfxVolume });
    } catch {
      return false;
    }
    this.active.push({ handle, endsAt });
    return true;
  }

  /**
   * Play a named cue from the library (or the asset pack when it provides one).
   * Returns false when muted/locked/suspended, the cue is unknown, or the driver is silent.
   */
  play(name: string, opts: PlayOptions = {}): boolean {
    if (!this.whenReady()) return false;
    const now = this.driver.now();
    const semitone = opts.semitone ?? 0;
    const gainMul = opts.gain ?? 1;
    const extraDelay = Math.max(0, opts.delay ?? 0);

    const sampleUrl = this.assetPack?.cues?.[name];
    if (sampleUrl && this.driver.playSample) {
      try {
        this.releaseSlot();
        const handle = this.driver.playSample(sampleUrl, {
          loop: false,
          volume: clamp(this.sfxVolume * gainMul, 0, 1),
        });
        if (handle) {
          this.active.push({ handle, endsAt: now + 3 + extraDelay });
          return true;
        }
      } catch {
        // fall back to synth
      }
    }

    const cue = this.library[name];
    if (!cue || cue.length === 0) return false;
    const factor = Math.pow(2, clamp(semitone, -48, 48) / 12);
    const tones: ToneSpec[] = cue.map((tone) => ({
      freq: clampFreq(tone.freq * factor),
      durMs: Math.max(10, tone.durMs),
      type: tone.type,
      gain: clamp((tone.gain ?? 0.05) * gainMul, 0.0005, MAX_CUE_PEAK_GAIN),
      slideTo: tone.slideTo !== undefined ? clampFreq(tone.slideTo * factor) : undefined,
      delay: Math.max(0, tone.delay ?? 0) + extraDelay,
    }));
    return this.fireTones(tones, now);
  }

  /** Direct synthesized tone kept for templates with custom frequencies. */
  playTone(freq: number, durMs = 80, options: ToneOptions = {}): boolean {
    if (!this.whenReady()) return false;
    const tone: ToneSpec = {
      freq: clampFreq(freq),
      durMs: Math.max(10, durMs),
      type: options.type ?? 'triangle',
      gain: clamp(options.gain ?? 0.06, 0.0005, MAX_CUE_PEAK_GAIN),
      slideTo: options.slideTo !== undefined ? clampFreq(options.slideTo) : undefined,
      delay: Math.max(0, options.delay ?? 0),
    };
    return this.fireTones([tone], this.driver.now());
  }

  /** Alias of playTone (legacy SynthSfx API). */
  tone(freq: number, durMs = 80, options: ToneOptions = {}): void {
    this.playTone(freq, durMs, options);
  }

  // ---------- music ----------

  private musicTarget(): number {
    return clamp(this.musicVolume * (this._duck ? this.duckFactor : 1), 0, 1);
  }

  private createMusicHandle(id: string): MusicHandle | null {
    const assetUrl = this.assetPack?.music?.[id];
    if (assetUrl && this.driver.playSample) {
      try {
        const handle = this.driver.playSample(assetUrl, { loop: true, volume: 0 });
        if (handle) return handle;
      } catch {
        // fall back to synth
      }
    }
    const pattern = this.patterns[id];
    if (!pattern) return null;
    try {
      return this.driver.startPattern(pattern, { volume: 0 });
    } catch {
      return null;
    }
  }

  private startMusic(id: string, fadeMs: number): boolean {
    const old = this.music;
    const handle = this.createMusicHandle(id);
    if (!handle) {
      if (old) {
        this.music = null;
        try {
          old.handle.stop(fadeMs);
        } catch {
          // ignore
        }
      }
      return false;
    }
    this.music = { id, handle };
    try {
      handle.setVolume(this.musicTarget(), fadeMs);
    } catch {
      // ignore
    }
    if (old && old.id !== id) {
      try {
        old.handle.stop(fadeMs);
      } catch {
        // ignore
      }
    }
    return true;
  }

  private stopMusic(fadeMs: number): void {
    if (!this.music) return;
    const old = this.music;
    this.music = null;
    try {
      old.handle.stop(fadeMs);
    } catch {
      // ignore
    }
  }

  private syncMusic(): void {
    if (!this.whenReady()) return;
    if (!this.wantedMusic) {
      this.stopMusic(this.fadeMs);
      return;
    }
    if (this.music?.id === this.wantedMusic) return;
    this.startMusic(this.wantedMusic, this.fadeMs);
  }

  /**
   * Set the desired BGM track (null stops music). The request is remembered while
   * muted/hidden and starts on the next unlock/visible/unmute transition.
   * Switching tracks crossfades: the new track fades in while the old fades out.
   */
  playMusic(trackId: string | null, opts: { fadeMs?: number } = {}): boolean {
    if (this.disposed) return false;
    const fade = Math.max(0, opts.fadeMs ?? this.fadeMs);
    if (trackId === null) {
      this.wantedMusic = null;
      this.stopMusic(fade);
      this.onMusicChange?.(null);
      return true;
    }
    if (!this.patterns[trackId] && !this.assetPack?.music?.[trackId]) return false;
    const changed = this.wantedMusic !== trackId;
    this.wantedMusic = trackId;
    if (changed) this.onMusicChange?.(trackId);
    if (this.whenReady()) {
      if (this.music?.id !== trackId) this.startMusic(trackId, fade);
    }
    return true;
  }

  /** Lower the BGM volume while a modal or system prompt is open. */
  duck(on: boolean): void {
    if (this._duck === on) return;
    this._duck = on;
    if (this.music && this.whenReady()) {
      try {
        this.music.handle.setVolume(this.musicTarget(), this.duckFadeMs);
      } catch {
        // ignore
      }
    }
  }

  // ---------- page lifecycle ----------

  /** Suspend audio for a reason (e.g. 'hidden', 'pagehide', 'manual'). Idempotent per reason. */
  pause(reason = 'manual'): void {
    if (this.disposed || this.pauseReasons.has(reason)) return;
    const first = this.pauseReasons.size === 0;
    this.pauseReasons.add(reason);
    if (!first) return;
    this.stopAllSfx(0.012);
    try {
      swallow(this.driver.suspend());
    } catch {
      // ignore
    }
  }

  /** Release a pause reason; resumes only once every reason is cleared. */
  resume(reason = 'manual'): void {
    if (this.disposed || !this.pauseReasons.delete(reason)) return;
    if (this.pauseReasons.size > 0) return;
    try {
      swallow(this.driver.resume());
    } catch {
      // ignore
    }
    this.syncMusic();
  }

  /**
   * Auto-suspend on `visibilitychange` (hidden) / `pagehide` and resume when visible /
   * `pageshow`. Returns a detach function.
   */
  attachLifecycle(doc: VisibilityDocumentLike): () => void {
    if (this.detachLifecycleFn) this.detachLifecycleFn();
    const isHidden = (): boolean => doc.hidden === true || doc.visibilityState === 'hidden';
    const onVisibility = (): void => {
      if (isHidden()) this.pause('hidden');
      else this.resume('hidden');
    };
    const onPageHide = (): void => this.pause('pagehide');
    const onPageShow = (): void => this.resume('pagehide');
    doc.addEventListener('visibilitychange', onVisibility);
    doc.addEventListener('pagehide', onPageHide);
    doc.addEventListener('pageshow', onPageShow);
    if (isHidden()) this.pause('hidden');
    const detach = (): void => {
      doc.removeEventListener('visibilitychange', onVisibility);
      doc.removeEventListener('pagehide', onPageHide);
      doc.removeEventListener('pageshow', onPageShow);
      if (this.detachLifecycleFn === detach) this.detachLifecycleFn = null;
    };
    this.detachLifecycleFn = detach;
    return detach;
  }

  // ---------- cleanup ----------

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachLifecycleFn?.();
    this.stopAllSfx(0);
    this.stopMusic(0);
    try {
      this.driver.dispose?.();
    } catch {
      // ignore
    }
  }
}