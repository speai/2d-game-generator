/** Audio contract shared by synthesized cues, music patterns, asset packs and drivers. */

export type OscType = 'sine' | 'triangle' | 'square' | 'sawtooth';

/** Single synthesized note. `delay` is relative to the start of its cue, in seconds. */
export interface ToneSpec {
  freq: number;
  durMs: number;
  type?: OscType;
  /** Linear peak gain before the driver's SFX volume. Clamped to MAX_CUE_PEAK_GAIN. */
  gain?: number;
  slideTo?: number;
  delay?: number;
}

export type SynthCue = readonly ToneSpec[];
export type SynthLibrary = Readonly<Record<string, SynthCue>>;

/** One note of a looping generative BGM pattern. `offsetMs` is within the loop. */
export interface MusicNote {
  freq: number;
  durMs: number;
  type?: OscType;
  gain?: number;
  offsetMs: number;
}

export interface MusicPattern {
  id: string;
  lengthMs: number;
  notes: readonly MusicNote[];
  gain?: number;
}

/**
 * Optional self-supplied / licensed asset pack. Every URL is optional; any cue or
 * track without a URL falls back to the built-in zero-asset synthesizer.
 */
export interface AssetPackManifest {
  name?: string;
  version?: string;
  license?: string;
  source?: string;
  /** Semantic cue name -> audio URL. */
  cues?: Readonly<Record<string, string>>;
  /** Music track id -> looping audio URL. */
  music?: Readonly<Record<string, string>>;
}

export interface PlayOptions {
  /** Pitch shift in semitones (merge chains, combo escalation). */
  semitone?: number;
  /** Multiplier on the cue's built-in gain (still clamped to the safety cap). */
  gain?: number;
  /** Extra start delay in seconds. */
  delay?: number;
}

export type AudioDriverState = 'uninitialized' | 'suspended' | 'running' | 'closed' | 'unavailable';

export interface AudioVoiceHandle {
  stop(fadeMs?: number): void;
}

export interface MusicHandle extends AudioVoiceHandle {
  setVolume(volume: number, rampMs?: number): void;
}

export interface PlayTonesRequest {
  tones: readonly ToneSpec[];
  /** Driver clock time (seconds) at which the cue starts; each tone adds its own delay. */
  when: number;
  /** SFX bus volume multiplier. */
  volume: number;
}

export interface StartPatternOptions {
  volume: number;
  when?: number;
}

export interface PlaySampleOptions {
  loop: boolean;
  volume: number;
}

/** Minimal injectable audio backend. Implementations: WebAudio, Noop, and test fakes. */
export interface AudioDriver {
  readonly name: string;
  now(): number;
  state(): AudioDriverState;
  unlock(): void | Promise<void>;
  suspend(): void | Promise<void>;
  resume(): void | Promise<void>;
  playTones(req: PlayTonesRequest): AudioVoiceHandle;
  startPattern(pattern: MusicPattern, opts: StartPatternOptions): MusicHandle | null;
  playSample?(url: string, opts: PlaySampleOptions): MusicHandle | null;
  dispose?(): void;
}

export interface AudioPrefsAdapter {
  loadMuted(): boolean | null;
  saveMuted(muted: boolean): void;
}

/** Tiny document shape so lifecycle can be unit-tested without a real DOM. */
export interface VisibilityDocumentLike {
  hidden?: boolean;
  visibilityState?: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}