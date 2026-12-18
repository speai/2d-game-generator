import { MAX_CUE_PEAK_GAIN } from './library';
import type {
  AudioDriver,
  AudioDriverState,
  AudioVoiceHandle,
  MusicHandle,
  MusicPattern,
  PlaySampleOptions,
  PlayTonesRequest,
  StartPatternOptions,
} from './types';

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Silent driver used when WebAudio is missing (SSR, tests, locked-down webviews).
 * Implements the same contract so AudioDirector needs no environment checks.
 */
export class NoopAudioDriver implements AudioDriver {
  readonly name = 'noop';

  now(): number {
    return 0;
  }

  state(): AudioDriverState {
    return 'unavailable';
  }

  unlock(): void {}
  suspend(): void {}
  resume(): void {}

  playTones(_req: PlayTonesRequest): AudioVoiceHandle {
    return { stop: () => {} };
  }

  startPattern(_pattern: MusicPattern, _opts: StartPatternOptions): MusicHandle | null {
    return null;
  }
}

type AudioContextCtor = new () => AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

interface ScheduledOsc {
  osc: OscillatorNode;
  gain: GainNode;
}

/**
 * Real WebAudio backend. Graph: sound sources -> limiter (DynamicsCompressor) ->
 * master gain -> destination. Creates the context lazily on the first user gesture
 * (unlock) so mobile autoplay policies are respected.
 */
export class WebAudioDriver implements AudioDriver {
  readonly name = 'webaudio';
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private unavailable = false;
  private readonly masterVolume: number;

  constructor(masterVolume = 0.8) {
    this.masterVolume = clamp(masterVolume, 0, 1);
  }

  now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  state(): AudioDriverState {
    if (this.unavailable) return 'unavailable';
    if (!this.ctx) return 'uninitialized';
    return this.ctx.state as AudioDriverState;
  }

  unlock(): void | Promise<void> {
    try {
      if (this.unavailable) return;
      if (!this.ctx) {
        const Ctor = getAudioContextCtor();
        if (!Ctor) {
          this.unavailable = true;
          return;
        }
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = this.masterVolume;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -18;
        limiter.knee.value = 16;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.2;
        master.connect(limiter);
        limiter.connect(ctx.destination);
        const bus = ctx.createGain();
        bus.gain.value = 0.9;
        bus.connect(master);
        this.ctx = ctx;
        this.master = master;
        this.sfxBus = bus;
      }
      if (this.ctx.state === 'suspended') {
        return this.ctx.resume().catch(() => {});
      }
    } catch {
      this.unavailable = true;
    }
  }

  suspend(): void | Promise<void> {
    try {
      if (this.ctx && this.ctx.state === 'running') return this.ctx.suspend().catch(() => {});
    } catch {
      // ignore
    }
  }

  resume(): void | Promise<void> {
    try {
      if (this.ctx && this.ctx.state === 'suspended') return this.ctx.resume().catch(() => {});
    } catch {
      // ignore
    }
  }

  playTones(req: PlayTonesRequest): AudioVoiceHandle {
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || ctx.state === 'closed') return { stop: () => {} };
    const scheduled: ScheduledOsc[] = [];
    try {
      const base = Math.max(req.when, ctx.currentTime);
      for (const tone of req.tones) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const start = base + (tone.delay ?? 0);
        const dur = Math.max(0.02, (tone.durMs || 50) / 1000);
        const freq = clamp(tone.freq, 20, 12000);
        const peak = clamp((tone.gain ?? 0.05) * req.volume, 0.0002, MAX_CUE_PEAK_GAIN);
        osc.type = tone.type ?? 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        if (tone.slideTo) {
          osc.frequency.exponentialRampToValueAtTime(clamp(tone.slideTo, 20, 12000), start + dur);
        }
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.012, dur * 0.5));
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(env);
        env.connect(bus);
        osc.start(start);
        osc.stop(start + dur + 0.03);
        scheduled.push({ osc, gain: env });
      }
    } catch {
      // Audio scheduling can throw if the context is closing — fail silent.
    }
    return {
      stop: (fadeMs = 0.015) => {
        try {
          const now = ctx.currentTime;
          const fade = Math.max(0.005, fadeMs);
          for (const item of scheduled) {
            item.gain.gain.cancelScheduledValues(now);
            item.gain.gain.setValueAtTime(Math.max(0.0001, item.gain.gain.value), now);
            item.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
            try {
              item.osc.stop(now + fade + 0.01);
            } catch {
              // already stopped
            }
          }
        } catch {
          // ignore
        }
        scheduled.length = 0;
      },
    };
  }

  startPattern(pattern: MusicPattern, opts: StartPatternOptions): MusicHandle | null {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state === 'closed') return null;
    try {
      const musicGain = ctx.createGain();
      musicGain.gain.value = clamp(opts.volume, 0, 1);
      musicGain.connect(master);

      const lengthMs = Math.max(400, pattern.lengthMs);
      const lengthSec = lengthMs / 1000;
      const startAt = opts.when ?? ctx.currentTime + 0.06;
      const live: OscillatorNode[] = [];
      let stopped = false;
      let loopIndex = 0;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const scheduleLoop = (t0: number): void => {
        const patternGain = pattern.gain ?? 1;
        for (const note of pattern.notes) {
          const start = t0 + note.offsetMs / 1000;
          if (start < ctx.currentTime - 0.05) continue;
          try {
            const osc = ctx.createOscillator();
            const env = ctx.createGain();
            const dur = Math.max(0.03, note.durMs / 1000);
            const peak = clamp((note.gain ?? 0.04) * patternGain, 0.0002, 0.08);
            osc.type = note.type ?? 'sine';
            osc.frequency.setValueAtTime(clamp(note.freq, 30, 4000), start);
            env.gain.setValueAtTime(0.0001, start);
            env.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.03, dur * 0.4));
            env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
            osc.connect(env);
            env.connect(musicGain);
            osc.start(start);
            osc.stop(start + dur + 0.05);
            live.push(osc);
            if (live.length > 64) live.splice(0, 32);
          } catch {
            // skip a note that cannot be scheduled
          }
        }
      };

      scheduleLoop(startAt);
      loopIndex = 1;
      const scheduleNext = (): void => {
        if (stopped) return;
        scheduleLoop(startAt + loopIndex * lengthSec);
        loopIndex++;
        timer = setTimeout(scheduleNext, Math.max(120, lengthMs - 140));
      };
      timer = setTimeout(scheduleNext, Math.max(120, lengthMs - 140));

      return {
        setVolume: (volume: number, rampMs = 0) => {
          try {
            const g = musicGain.gain;
            const now = ctx.currentTime;
            const target = clamp(volume, 0, 1);
            const sec = Math.max(0, rampMs) / 1000;
            g.cancelScheduledValues(now);
            g.setValueAtTime(g.value, now);
            if (sec <= 0.001) g.value = target;
            else g.linearRampToValueAtTime(target, now + sec);
          } catch {
            // ignore
          }
        },
        stop: (fadeMs = 0.02) => {
          if (stopped) return;
          stopped = true;
          if (timer) {
            clearTimeout(timer);
            timer = null;
          }
          const now = ctx.currentTime;
          const sec = Math.max(0, fadeMs) / 1000;
          try {
            const g = musicGain.gain;
            g.cancelScheduledValues(now);
            g.setValueAtTime(g.value, now);
            g.linearRampToValueAtTime(0.0001, now + sec);
          } catch {
            // ignore
          }
          setTimeout(
            () => {
              try {
                musicGain.disconnect();
              } catch {
                // ignore
              }
              for (const osc of live) {
                try {
                  osc.stop();
                } catch {
                  // already stopped
                }
              }
            },
            sec * 1000 + 100,
          );
        },
      };
    } catch {
      return null;
    }
  }

  playSample(url: string, opts: PlaySampleOptions): MusicHandle | null {
    if (typeof Audio === 'undefined') return null;
    try {
      const audio = new Audio(url);
      audio.loop = opts.loop;
      audio.preload = 'auto';
      audio.volume = clamp(opts.volume, 0, 1);
      void audio.play().catch(() => {});
      return {
        setVolume: (volume: number, rampMs = 0) => {
          const target = clamp(volume, 0, 1);
          if (rampMs <= 20) {
            audio.volume = target;
            return;
          }
          const from = audio.volume;
          const steps = Math.max(1, Math.round(rampMs / 30));
          let step = 0;
          const id = setInterval(() => {
            step++;
            audio.volume = clamp(from + ((target - from) * step) / steps, 0, 1);
            if (step >= steps) clearInterval(id);
          }, 30);
        },
        stop: () => {
          try {
            audio.pause();
            audio.removeAttribute('src');
          } catch {
            // ignore
          }
        },
      };
    } catch {
      return null;
    }
  }

  dispose(): void {
    try {
      if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
  }
}

/** Pick the WebAudio driver when available, otherwise a silent Noop driver. */
export function createDefaultDriver(masterVolume = 0.8): AudioDriver {
  return getAudioContextCtor() ? new WebAudioDriver(masterVolume) : new NoopAudioDriver();
}