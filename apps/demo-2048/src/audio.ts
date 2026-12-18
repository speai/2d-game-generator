export type SfxName = 'slide' | 'merge' | 'spawn' | 'bump' | 'undo' | 'over' | 'win' | 'click';

/**
 * Zero-asset sound effects synthesized with WebAudio.
 * Keeps the demo small and gives merge sounds a rising pitch by tile level.
 * Promote to a real audio manager (buffers, music, ducking) once a second game needs it.
 */
export class Sfx {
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

  play(name: SfxName, variation = 0): void {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;

    switch (name) {
      case 'click':
        this.tone(t, 700, 0.04, 'sine', 0.05);
        break;
      case 'slide':
        this.tone(t, 300, 0.07, 'triangle', 0.035, 240);
        break;
      case 'merge': {
        const freq = 420 * Math.pow(2, Math.min(14, variation) / 12);
        this.tone(t, freq, 0.14, 'triangle', 0.075);
        this.tone(t + 0.045, freq * 1.5, 0.14, 'sine', 0.04);
        break;
      }
      case 'spawn':
        this.tone(t, 520, 0.05, 'sine', 0.03, 660);
        break;
      case 'bump':
        this.tone(t, 120, 0.06, 'square', 0.025);
        break;
      case 'undo':
        this.tone(t, 440, 0.08, 'triangle', 0.045, 330);
        break;
      case 'over':
        this.tone(t, 392, 0.18, 'triangle', 0.07);
        this.tone(t + 0.16, 330, 0.18, 'triangle', 0.07);
        this.tone(t + 0.32, 262, 0.3, 'triangle', 0.07);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((freq, i) => this.tone(t + i * 0.08, freq, 0.2, 'triangle', 0.06));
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
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }
}