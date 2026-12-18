export type WhackSfxName = 'click' | 'hit' | 'gold' | 'bomb' | 'miss' | 'escape' | 'tick' | 'over';

/** Zero-asset WebAudio effects for the whack template. */
export class WhackSfx {
  private ctx: AudioContext | null = null;
  muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  /** Call from the first user gesture so browsers allow audio playback. */
  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  play(name: WhackSfxName, variation = 0): void {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const step = Math.min(10, Math.max(0, variation));

    switch (name) {
      case 'click':
        this.tone(t, 700, 0.04, 'sine', 0.05);
        break;
      case 'hit':
        this.tone(t, 170 + step * 10, 0.06, 'triangle', 0.09, 130 + step * 8);
        this.tone(t + 0.012, 520 + step * 45, 0.06, 'sine', 0.045);
        break;
      case 'gold':
        [784, 988, 1175, 1568].forEach((freq, i) => this.tone(t + i * 0.065, freq, 0.16, 'triangle', 0.06));
        break;
      case 'bomb':
        this.tone(t, 110, 0.28, 'square', 0.11, 42);
        this.tone(t + 0.03, 60, 0.3, 'sawtooth', 0.05, 30);
        break;
      case 'miss':
        this.tone(t, 180, 0.07, 'triangle', 0.03, 120);
        break;
      case 'escape':
        this.tone(t, 430, 0.1, 'sine', 0.035, 250);
        break;
      case 'tick':
        this.tone(t, 880, 0.035, 'sine', 0.045);
        break;
      case 'over':
        [523, 392, 330, 262].forEach((freq, i) => this.tone(t + i * 0.13, freq, 0.22, 'triangle', 0.07));
        break;
    }
  }

  private tone(
    start: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }
}