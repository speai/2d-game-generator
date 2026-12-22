import {
  flashAlpha,
  particleOpacity,
  particleScale,
  popProgress,
  shakeOffset,
  type FxParticle,
  type FxPop,
  type FxState,
} from '@games/fx';

const STAR_CLIP =
  'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';

function applyParticleStyle(el: HTMLElement, p: FxParticle): void {
  const scale = particleScale(p);
  el.style.left = `${p.x.toFixed(2)}%`;
  el.style.top = `${p.y.toFixed(2)}%`;
  el.style.width = `${p.size.toFixed(1)}px`;
  el.style.height = `${p.size.toFixed(1)}px`;
  el.style.opacity = particleOpacity(p).toFixed(3);
  el.style.transform = `translate(-50%, -50%) rotate(${p.rot.toFixed(1)}deg) scale(${scale.toFixed(2)})`;
  if (p.shape === 'ring') {
    el.style.background = 'transparent';
    el.style.border = `2px solid ${p.color}`;
    el.style.borderRadius = '50%';
    el.style.clipPath = '';
  } else if (p.shape === 'confetti') {
    el.style.background = p.color;
    el.style.border = '';
    el.style.borderRadius = '1.5px';
    el.style.clipPath = '';
    el.style.height = `${(p.size * 1.55).toFixed(1)}px`;
  } else if (p.shape === 'star') {
    el.style.background = p.color;
    el.style.border = '';
    el.style.borderRadius = '0';
    el.style.clipPath = STAR_CLIP;
  } else {
    el.style.background = p.color;
    el.style.border = '';
    el.style.borderRadius = '50%';
    el.style.clipPath = '';
  }
}

function applyPopStyle(el: HTMLElement, p: FxPop): void {
  const prog = popProgress(p);
  el.style.left = `${p.x.toFixed(2)}%`;
  el.style.top = `${p.y.toFixed(2)}%`;
  el.style.opacity = Math.min(1, prog * 2.2).toFixed(3);
  el.style.transform = `translate(-50%, -50%) translateY(${(-(1 - prog) * 22).toFixed(1)}px) scale(${(0.86 + prog * 0.22).toFixed(2)})`;
}

/**
 * Minimal DOM renderer for `@games/fx` state. Call `render(state)` from the
 * template's game loop; it keys elements by particle/pop id and reuses nodes,
 * so no listener or timer is created here. Styles are inline to keep the
 * renderer independent from any template stylesheet.
 */
export class FxDomRenderer {
  private readonly particles = new Map<number, HTMLElement>();
  private readonly pops = new Map<number, HTMLElement>();
  private readonly flashEl: HTMLElement;

  constructor(private readonly container: HTMLElement) {
    container.style.pointerEvents = 'none';
    if (typeof document !== 'undefined') {
      this.flashEl = document.createElement('div');
      this.flashEl.className = 'fx-flash';
      this.flashEl.setAttribute('aria-hidden', 'true');
      this.flashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;display:none';
      container.appendChild(this.flashEl);
    } else {
      this.flashEl = null as unknown as HTMLElement;
    }
  }

  render(state: FxState): void {
    const seen = new Set<number>();
    for (const p of state.particles) {
      seen.add(p.id);
      let el = this.particles.get(p.id);
      if (!el) {
        el = document.createElement('span');
        el.className = `fx-p fx-p--${p.shape}`;
        el.setAttribute('aria-hidden', 'true');
        el.style.position = 'absolute';
        el.style.willChange = 'transform, opacity';
        this.container.appendChild(el);
        this.particles.set(p.id, el);
      }
      applyParticleStyle(el, p);
    }
    for (const [id, el] of this.particles) {
      if (!seen.has(id)) {
        el.remove();
        this.particles.delete(id);
      }
    }

    const seenPops = new Set<number>();
    for (const p of state.pops) {
      seenPops.add(p.id);
      let el = this.pops.get(p.id);
      if (!el) {
        el = document.createElement('span');
        el.className = `fx-pop fx-pop--${p.tone}`;
        el.textContent = p.text;
        el.style.position = 'absolute';
        el.style.whiteSpace = 'nowrap';
        el.style.fontWeight = '800';
        el.style.fontSize = 'clamp(13px, 4vw, 18px)';
        el.style.letterSpacing = '0.02em';
        el.style.textShadow = '0 1px 0 rgba(255,255,255,0.65), 0 2px 8px rgba(15,23,42,0.22)';
        const toneColor: Record<FxPop['tone'], string> = {
          good: 'var(--accent-strong, #0f766e)',
          bad: 'var(--danger, #dc2626)',
          info: 'var(--text-2, #334155)',
          gold: '#b45309',
        };
        el.style.color = toneColor[p.tone] ?? toneColor.info;
        this.container.appendChild(el);
        this.pops.set(p.id, el);
      }
      applyPopStyle(el, p);
    }
    for (const [id, el] of this.pops) {
      if (!seenPops.has(id)) {
        el.remove();
        this.pops.delete(id);
      }
    }

    if (this.flashEl) {
      const alpha = flashAlpha(state);
      if (alpha > 0) {
        this.flashEl.style.display = 'block';
        this.flashEl.style.background = state.flash.color;
        this.flashEl.style.opacity = alpha.toFixed(3);
      } else {
        this.flashEl.style.display = 'none';
        this.flashEl.style.opacity = '0';
      }
    }
  }

  clear(): void {
    for (const el of this.particles.values()) el.remove();
    for (const el of this.pops.values()) el.remove();
    this.particles.clear();
    this.pops.clear();
    if (this.flashEl) {
      this.flashEl.style.display = 'none';
      this.flashEl.style.opacity = '0';
    }
  }
}

/** Writes the current shake offset into CSS variables on `el`. */
export function applyFxShake(el: HTMLElement, state: FxState): void {
  const o = shakeOffset(state);
  el.style.setProperty('--fx-sx', String(o.x));
  el.style.setProperty('--fx-sy', String(o.y));
  el.style.setProperty('--fx-rot', String(o.rot));
}