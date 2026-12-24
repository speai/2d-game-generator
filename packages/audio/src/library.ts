import type { AssetPackManifest, MusicNote, MusicPattern, SynthLibrary } from './types';

/** Hard ceiling for one synthesized note's peak gain (before the master compressor). */
export const MAX_CUE_PEAK_GAIN = 0.1;
/** Master output volume. Combined with per-cue cap and limiter keeps output from clipping. */
export const DEFAULT_MASTER_VOLUME = 0.8;
export const DEFAULT_SFX_VOLUME = 0.9;
/** BGM bus volume; pattern note gains are relative and sit well below SFX. */
export const DEFAULT_MUSIC_VOLUME = 0.5;
/** BGM volume multiplier while ducked (modal open / system prompt). */
export const DEFAULT_DUCK_FACTOR = 0.3;
export const DEFAULT_MAX_SFX = 12;
export const DEFAULT_FADE_MS = 420;
export const DEFAULT_DUCK_FADE_MS = 180;

const n = (freq: number, durMs: number, type: MusicNote['type'], gain: number, offsetMs: number): MusicNote => ({
  freq,
  durMs,
  type,
  gain,
  offsetMs,
});

function melody(
  notes: ReadonlyArray<readonly [number, number]>,
  stepMs: number,
  type: MusicNote['type'],
  gain: number,
  startMs = 0,
): MusicNote[] {
  return notes.map(([freq, durMs], i) => n(freq, durMs, type, gain, startMs + i * stepMs));
}

/** Default zero-asset synthesized cue library. All gains stay <= MAX_CUE_PEAK_GAIN. */
export const DEFAULT_SYNTH_LIBRARY: SynthLibrary = {
  // UI
  click: [{ freq: 540, durMs: 40, type: 'triangle', gain: 0.045 }],
  select: [{ freq: 660, durMs: 46, type: 'sine', gain: 0.05 }],
  flip: [{ freq: 420, durMs: 55, type: 'sine', gain: 0.05, slideTo: 600 }],
  undo: [{ freq: 440, durMs: 80, type: 'triangle', gain: 0.045, slideTo: 330 }],
  bump: [{ freq: 120, durMs: 60, type: 'square', gain: 0.025 }],
  warn: [{ freq: 190, durMs: 190, type: 'sawtooth', gain: 0.05, slideTo: 110 }],
  // Progress
  match: [
    { freq: 880, durMs: 90, type: 'sine', gain: 0.06 },
    { freq: 1320, durMs: 110, type: 'sine', gain: 0.05, delay: 0.07 },
  ],
  mismatch: [{ freq: 310, durMs: 130, type: 'triangle', gain: 0.04, slideTo: 210 }],
  success: [
    { freq: 523.25, durMs: 120, type: 'triangle', gain: 0.06 },
    { freq: 659.25, durMs: 120, type: 'triangle', gain: 0.06, delay: 0.075 },
    { freq: 783.99, durMs: 120, type: 'triangle', gain: 0.06, delay: 0.15 },
    { freq: 1046.5, durMs: 140, type: 'triangle', gain: 0.06, delay: 0.225 },
  ],
  fail: [{ freq: 240, durMs: 240, type: 'sawtooth', gain: 0.05, slideTo: 110 }],
  over: [
    { freq: 392, durMs: 180, type: 'triangle', gain: 0.07 },
    { freq: 330, durMs: 180, type: 'triangle', gain: 0.07, delay: 0.16 },
    { freq: 262, durMs: 300, type: 'triangle', gain: 0.07, delay: 0.32 },
  ],
  win: [
    { freq: 523, durMs: 200, type: 'triangle', gain: 0.06 },
    { freq: 659, durMs: 200, type: 'triangle', gain: 0.06, delay: 0.08 },
    { freq: 784, durMs: 200, type: 'triangle', gain: 0.06, delay: 0.16 },
    { freq: 1047, durMs: 220, type: 'triangle', gain: 0.06, delay: 0.24 },
  ],
  record: [
    { freq: 659.25, durMs: 110, type: 'sine', gain: 0.055 },
    { freq: 880, durMs: 110, type: 'sine', gain: 0.055, delay: 0.08 },
    { freq: 1046.5, durMs: 140, type: 'sine', gain: 0.06, delay: 0.16 },
    { freq: 1318.5, durMs: 220, type: 'triangle', gain: 0.055, delay: 0.24 },
  ],
  combo: [
    { freq: 740, durMs: 50, type: 'sine', gain: 0.04 },
    { freq: 988, durMs: 70, type: 'sine', gain: 0.045, delay: 0.04 },
  ],
  finish: [{ freq: 420, durMs: 90, type: 'triangle', gain: 0.04 }],
  // Board / grid
  slide: [{ freq: 300, durMs: 70, type: 'triangle', gain: 0.035, slideTo: 240 }],
  merge: [
    { freq: 420, durMs: 140, type: 'triangle', gain: 0.075 },
    { freq: 630, durMs: 140, type: 'sine', gain: 0.04, delay: 0.045 },
  ],
  spawn: [{ freq: 520, durMs: 50, type: 'sine', gain: 0.03, slideTo: 660 }],
  place: [{ freq: 520, durMs: 40, type: 'triangle', gain: 0.05 }],
  placeAi: [{ freq: 360, durMs: 45, type: 'sine', gain: 0.04 }],
  flag: [{ freq: 620, durMs: 45, type: 'square', gain: 0.03 }],
  open: [{ freq: 520, durMs: 38, type: 'sine', gain: 0.035 }],
  reveal: [{ freq: 480, durMs: 60, type: 'sine', gain: 0.04, slideTo: 640 }],
  pour: [{ freq: 560, durMs: 110, type: 'sine', gain: 0.05, slideTo: 340 }],
  digit: [{ freq: 620, durMs: 70, type: 'sine', gain: 0.045 }],
  erase: [{ freq: 300, durMs: 60, type: 'sine', gain: 0.04 }],
  push: [{ freq: 300, durMs: 60, type: 'triangle', gain: 0.05, slideTo: 200 }],
  step: [{ freq: 460, durMs: 30, type: 'sine', gain: 0.028 }],
  // Arcade
  hit: [
    { freq: 170, durMs: 60, type: 'triangle', gain: 0.09, slideTo: 130 },
    { freq: 520, durMs: 60, type: 'sine', gain: 0.045, delay: 0.012 },
  ],
  gold: [
    { freq: 784, durMs: 160, type: 'triangle', gain: 0.06 },
    { freq: 988, durMs: 160, type: 'triangle', gain: 0.06, delay: 0.065 },
    { freq: 1175, durMs: 160, type: 'triangle', gain: 0.06, delay: 0.13 },
    { freq: 1568, durMs: 180, type: 'triangle', gain: 0.06, delay: 0.195 },
  ],
  bomb: [
    { freq: 110, durMs: 280, type: 'square', gain: 0.095, slideTo: 42 },
    { freq: 60, durMs: 300, type: 'sawtooth', gain: 0.05, slideTo: 30, delay: 0.03 },
  ],
  miss: [{ freq: 180, durMs: 70, type: 'triangle', gain: 0.03, slideTo: 120 }],
  escape: [{ freq: 430, durMs: 100, type: 'sine', gain: 0.035, slideTo: 250 }],
  tick: [{ freq: 880, durMs: 35, type: 'sine', gain: 0.045 }],
  score: [{ freq: 760, durMs: 70, type: 'sine', gain: 0.05, slideTo: 990 }],
  flap: [{ freq: 520, durMs: 60, type: 'triangle', gain: 0.045, slideTo: 720 }],
  eat: [{ freq: 680, durMs: 60, type: 'sine', gain: 0.05, slideTo: 940 }],
  turn: [{ freq: 460, durMs: 26, type: 'square', gain: 0.02 }],
};

/**
 * Default generative BGM loops (zero assets). Notes are soft and sparse so they
 * sit under SFX; `DEFAULT_MUSIC_VOLUME` (0.5) scales the whole pattern.
 */
export const DEFAULT_MUSIC_PATTERNS: Readonly<Record<string, MusicPattern>> = {
  calm: {
    id: 'calm',
    lengthMs: 9600,
    notes: [
      // gentle pad bass every 1.6s
      n(130.81, 1200, 'triangle', 0.04, 0),
      n(164.81, 1200, 'triangle', 0.035, 1600),
      n(146.83, 1200, 'triangle', 0.035, 3200),
      n(130.81, 1200, 'triangle', 0.04, 4800),
      n(164.81, 1200, 'triangle', 0.035, 6400),
      n(146.83, 1200, 'triangle', 0.035, 8000),
      // pentatonic arpeggio every 0.8s
      ...melody(
        [
          [261.63, 520],
          [329.63, 520],
          [392.0, 520],
          [523.25, 620],
          [440.0, 520],
          [392.0, 520],
          [329.63, 520],
          [293.66, 560],
          [329.63, 520],
          [392.0, 520],
          [440.0, 520],
          [523.25, 620],
        ],
        800,
        'sine',
        0.055,
      ),
    ],
  },
  pulse: {
    id: 'pulse',
    lengthMs: 6400,
    notes: [
      // soft pulse bass on a 4-step cycle
      n(130.81, 220, 'triangle', 0.05, 0),
      n(130.81, 160, 'triangle', 0.035, 400),
      n(164.81, 220, 'triangle', 0.045, 800),
      n(130.81, 160, 'triangle', 0.035, 1200),
      n(146.83, 220, 'triangle', 0.045, 1600),
      n(130.81, 160, 'triangle', 0.035, 2000),
      n(174.61, 220, 'triangle', 0.045, 2400),
      n(130.81, 160, 'triangle', 0.035, 2800),
      n(130.81, 220, 'triangle', 0.05, 3200),
      n(130.81, 160, 'triangle', 0.035, 3600),
      n(164.81, 220, 'triangle', 0.045, 4000),
      n(130.81, 160, 'triangle', 0.035, 4400),
      n(146.83, 220, 'triangle', 0.045, 4800),
      n(130.81, 160, 'triangle', 0.035, 5200),
      n(196.0, 220, 'triangle', 0.045, 5600),
      n(146.83, 160, 'triangle', 0.035, 6000),
      // sparse plucks
      n(523.25, 180, 'sine', 0.05, 200),
      n(659.25, 180, 'sine', 0.045, 1000),
      n(783.99, 180, 'sine', 0.045, 1800),
      n(659.25, 180, 'sine', 0.045, 2600),
      n(880.0, 200, 'sine', 0.045, 3400),
      n(783.99, 180, 'sine', 0.045, 4200),
      n(659.25, 180, 'sine', 0.045, 5000),
      n(523.25, 200, 'sine', 0.05, 5800),
    ],
  },
upbeat: {
    id: 'upbeat',
    lengthMs: 8000,
    notes: [
      // bouncy half-second bass grid: Am - C - F - G twice
      n(110.0, 240, 'triangle', 0.05, 0),
      n(110.0, 160, 'triangle', 0.035, 500),
      n(130.81, 240, 'triangle', 0.045, 1000),
      n(130.81, 160, 'triangle', 0.035, 1500),
      n(87.31, 240, 'triangle', 0.05, 2000),
      n(87.31, 160, 'triangle', 0.035, 2500),
      n(98.0, 240, 'triangle', 0.045, 3000),
      n(98.0, 160, 'triangle', 0.035, 3500),
      n(110.0, 240, 'triangle', 0.05, 4000),
      n(110.0, 160, 'triangle', 0.035, 4500),
      n(130.81, 240, 'triangle', 0.045, 5000),
      n(130.81, 160, 'triangle', 0.035, 5500),
      n(87.31, 240, 'triangle', 0.05, 6000),
      n(87.31, 160, 'triangle', 0.035, 6500),
      n(98.0, 240, 'triangle', 0.045, 7000),
      n(98.0, 160, 'triangle', 0.035, 7500),
      // off-beat plucks
      ...melody(
        [
          [440.0, 150],
          [523.25, 150],
          [659.25, 150],
          [523.25, 150],
          [349.23, 150],
          [440.0, 150],
          [523.25, 150],
          [440.0, 150],
          [523.25, 150],
          [659.25, 150],
          [783.99, 150],
          [659.25, 150],
          [392.0, 150],
          [493.88, 150],
          [587.33, 150],
          [493.88, 150],
        ],
        500,
        'sine',
        0.042,
        250,
      ),
      // top sparkle every second
      ...melody(
        [
          [783.99, 200],
          [880.0, 200],
          [1046.5, 200],
          [987.77, 200],
          [783.99, 200],
          [880.0, 200],
          [1174.66, 220],
          [987.77, 200],
        ],
        1000,
        'triangle',
        0.03,
        750,
      ),
    ],
  },
  drive: {
    id: 'drive',
    lengthMs: 7200,
    notes: [
      // driving Em riff on a 450ms grid
      n(82.41, 190, 'triangle', 0.052, 0),
      n(82.41, 150, 'triangle', 0.035, 450),
      n(98.0, 190, 'triangle', 0.045, 900),
      n(110.0, 170, 'triangle', 0.042, 1350),
      n(82.41, 190, 'triangle', 0.052, 1800),
      n(82.41, 150, 'triangle', 0.035, 2250),
      n(130.81, 190, 'triangle', 0.045, 2700),
      n(146.83, 170, 'triangle', 0.042, 3150),
      n(82.41, 190, 'triangle', 0.052, 3600),
      n(82.41, 150, 'triangle', 0.035, 4050),
      n(98.0, 190, 'triangle', 0.045, 4500),
      n(110.0, 170, 'triangle', 0.042, 4950),
      n(82.41, 190, 'triangle', 0.052, 5400),
      n(82.41, 150, 'triangle', 0.035, 5850),
      n(130.81, 190, 'triangle', 0.045, 6300),
      n(146.83, 170, 'triangle', 0.042, 6750),
      // off-beat plucks
      ...melody(
        [
          [659.25, 130],
          [783.99, 130],
          [987.77, 130],
          [880.0, 130],
          [659.25, 130],
          [783.99, 130],
          [1046.5, 130],
          [987.77, 130],
          [659.25, 130],
          [783.99, 130],
          [987.77, 130],
          [1046.5, 130],
          [659.25, 130],
          [783.99, 130],
          [1174.66, 130],
          [987.77, 130],
        ],
        450,
        'sine',
        0.04,
        225,
      ),
      // lead line
      ...melody(
        [
          [440.0, 210],
          [493.88, 210],
          [587.33, 210],
          [493.88, 210],
          [440.0, 210],
          [523.25, 210],
          [659.25, 210],
          [587.33, 210],
        ],
        900,
        'triangle',
        0.032,
        675,
      ),
    ],
  },
};

const URL_RE = /^(https?:|data:audio\/|\/|\.\/|\.\.\/)/i;

function parseStringMap(value: unknown, checkUrl: boolean): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const url = raw.trim();
    if (checkUrl && !URL_RE.test(url)) continue;
    out[key] = url;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Validate an untrusted/optional asset-pack manifest; returns null when malformed. */
export function parseAssetPack(raw: unknown): AssetPackManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const pack: AssetPackManifest = {};
  if (typeof r.name === 'string') pack.name = r.name;
  if (typeof r.version === 'string') pack.version = r.version;
  if (typeof r.license === 'string') pack.license = r.license;
  if (typeof r.source === 'string') pack.source = r.source;
  const cues = parseStringMap(r.cues, true);
  const music = parseStringMap(r.music, true);
  if (cues) pack.cues = cues;
  if (music) pack.music = music;
  return pack.cues || pack.music || pack.name ? pack : null;
}

export function mergeLibrary(overrides?: SynthLibrary): SynthLibrary {
  return overrides ? { ...DEFAULT_SYNTH_LIBRARY, ...overrides } : DEFAULT_SYNTH_LIBRARY;
}

export function mergePatterns(overrides?: Readonly<Record<string, MusicPattern>>): Readonly<Record<string, MusicPattern>> {
  return overrides ? { ...DEFAULT_MUSIC_PATTERNS, ...overrides } : DEFAULT_MUSIC_PATTERNS;
}