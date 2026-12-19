import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  WHACK_COLS,
  kernelWhack,
  normalizeConfig,
  type ActiveCritter,
  type EventWhack,
  type StateWhack,
  type WhackDifficulty,
  type WhackKind,
} from '@games/kernel-whack';
import {
  $,
  AudioDirector,
  DARK_THEMES,
  DialogController,
  applyBrandToDocument,
  applyTheme,
  formatNumber,
  hapticCue,
  installMobileShell,
  isThemeName,
  newSeed,
  nextTheme,
  prefersReducedMotion,
  pulseClass,
  resolveThemeColor,
  setText,
  syncSystemChrome,
  watchReducedMotion,
  type BrandConfig,
  type ThemeName,
  platformStorage,
} from '@games/ui';
import { CRITTER_LABEL, CRITTER_SVG } from './art';

export interface GameWhackOptions {
  /** 6 | 9 | 12 holes (closest valid value). */
  holes?: number;
  /** Round length in ms (10–120 s). */
  durationMs?: number;
  difficulty?: WhackDifficulty;
}

export interface GameWhackRuntimeConfig {
  brand: BrandConfig;
  game?: GameWhackOptions;
}

interface SavedWhack {
  best: number;
  bestCombo: number;
}

interface Prefs {
  theme: ThemeName;
  muted: boolean;
}

interface HoleEls {
  root: HTMLButtonElement;
  critter: HTMLSpanElement;
}

/**
 * Boots the whack-a-mole template into the DOM shell (the standalone index.html
 * or the generator runtime shell must already be in place). Shared by `main.ts`
 * and `runtime.ts`.
 */
export function bootWhack(config: GameWhackRuntimeConfig): void {
  installMobileShell();
  const brand = config.brand;
  const options = normalizeConfig(config.game);
  const SAVE_SLOT = `${brand.id}-save`;
  const PREFS_SLOT = `${brand.id}-prefs`;

  const saveStore = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));

  // ---------- preferences ----------
  const savedPrefs = saveStore.load<Partial<Prefs>>(PREFS_SLOT, {});
  const fallbackTheme: ThemeName = isThemeName(brand.defaultTheme) ? brand.defaultTheme : 'cream';
  let theme: ThemeName = isThemeName(savedPrefs.theme) ? savedPrefs.theme : fallbackTheme;
  let muted = savedPrefs.muted === true;

  // ---------- saved records ----------
  const saved = saveStore.load<Partial<SavedWhack>>(SAVE_SLOT, {});
  let best = typeof saved.best === 'number' && Number.isFinite(saved.best) ? Math.max(0, saved.best) : 0;
  let bestCombo =
    typeof saved.bestCombo === 'number' && Number.isFinite(saved.bestCombo) ? Math.max(0, saved.bestCombo) : 0;
  let bestAtRoundStart = best;

  // ---------- round state ----------
  let state: StateWhack = kernelWhack.createInitialState(newSeed(), options);
  let round = 0;
  let lastTickSec = -1;
  let popTimer: number | undefined;

  // ---------- DOM ----------
  const boardEl = $<HTMLDivElement>('#board');
  const scoreEl = $<HTMLSpanElement>('#score');
  const bestEl = $<HTMLSpanElement>('#best');
  const comboEl = $<HTMLSpanElement>('#combo');
  const timeEl = $<HTMLSpanElement>('#time');
  const timeFill = $<HTMLElement>('#time-fill');
  const timebarEl = $<HTMLDivElement>('.timebar');
  const modal = $<HTMLDivElement>('#modal');
  const modalScoreEl = $<HTMLSpanElement>('#modal-score');
  const modalComboEl = $<HTMLSpanElement>('#modal-combo');
  const modalSummaryEl = $<HTMLParagraphElement>('#modal-summary');
  const modalRestartBtn = $<HTMLButtonElement>('#modal-restart');
  const restartBtn = $<HTMLButtonElement>('#btn-restart');
  const themeBtn = $<HTMLButtonElement>('#btn-theme');
  const soundBtn = $<HTMLButtonElement>('#btn-sound');
  const icoSoundOn = $<SVGSVGElement>('#ico-sound-on');
  const icoSoundOff = $<SVGSVGElement>('#ico-sound-off');
  const toastEl = $<HTMLDivElement>('#toast');

  const sfx = new AudioDirector({ music: 'pulse' });
  sfx.setMuted(muted, { silent: true });
  let reducedMotion = prefersReducedMotion();
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });
  watchReducedMotion((reduced) => {
    reducedMotion = reduced;
  });

  applyBrandToDocument(brand);
  applyTheme(theme);
  applyThemeColor();

  // ---------- board DOM ----------
  const rows = Math.max(1, Math.round(state.holes / WHACK_COLS));
  boardEl.style.setProperty('--rows', String(rows));
  const holes: HoleEls[] = [];
  const shownKind: (WhackKind | null)[] = [];
  const shownHurry: boolean[] = [];

  for (let i = 0; i < state.holes; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hole';
    btn.dataset.hole = String(i);
    btn.style.setProperty('--i', String(i));
    btn.setAttribute('aria-label', '空洞');
    const pit = document.createElement('span');
    pit.className = 'hole__pit';
    const critter = document.createElement('span');
    critter.className = 'hole__critter';
    btn.append(pit, critter);
    boardEl.appendChild(btn);
    holes.push({ root: btn, critter });
    shownKind.push(null);
    shownHurry.push(false);
  }

  // ---------- HUD rendering (diffed) ----------
  let lastScore = -1;
  let lastBest = -1;
  let lastCombo = -1;
  let lastTimeText = '';
  let lastPct = -1;

  function renderHud(): void {
    if (state.score !== lastScore) {
      lastScore = state.score;
      setText(scoreEl, formatNumber(state.score));
    }
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, formatNumber(best));
    }
    if (state.combo !== lastCombo) {
      lastCombo = state.combo;
      setText(comboEl, `×${state.combo}`);
    }
  }

  function renderTimer(): void {
    const remainingMs = Math.max(0, state.durationMs - state.elapsedMs);
    const frac = remainingMs / state.durationMs;
    timeFill.style.transform = `scaleX(${frac})`;
    const text = `${(remainingMs / 1000).toFixed(1)}s`;
    if (text !== lastTimeText) {
      lastTimeText = text;
      setText(timeEl, text);
    }
    const pct = Math.round(frac * 100);
    if (pct !== lastPct) {
      lastPct = pct;
      timebarEl.setAttribute('aria-valuenow', String(pct));
      timebarEl.classList.toggle('is-low', remainingMs <= 5000);
    }
  }

  function renderBoard(): void {
    const byHole = new Map<number, ActiveCritter>();
    for (const c of state.active) byHole.set(c.hole, c);

    for (let i = 0; i < holes.length; i++) {
      const el = holes[i] as HoleEls;
      const critter = byHole.get(i) ?? null;
      const kind = critter?.kind ?? null;
      if (shownKind[i] !== kind) {
        shownKind[i] = kind;
        if (kind) {
          el.critter.innerHTML = CRITTER_SVG[kind];
          el.root.dataset.kind = kind;
          el.root.setAttribute('aria-label', CRITTER_LABEL[kind]);
        } else {
          el.critter.innerHTML = '';
          delete el.root.dataset.kind;
          el.root.setAttribute('aria-label', '空洞');
        }
        el.root.classList.toggle('is-up', kind !== null);
      }
      const hurry = critter !== null && critter.remainingMs / critter.ttlMs < 0.32;
      if (shownHurry[i] !== hurry) {
        shownHurry[i] = hurry;
        el.root.classList.toggle('is-hurry', hurry);
      }
    }
  }

  // ---------- feedback helpers ----------
  function applyThemeColor(): void {
    const color = resolveThemeColor(theme, brand.themeColors);
    syncSystemChrome(color, DARK_THEMES.includes(theme));
  }

  function reflectSoundUi(): void {
    icoSoundOn.toggleAttribute('hidden', muted);
    icoSoundOff.toggleAttribute('hidden', !muted);
    const label = muted ? '开启音效' : '关闭音效';
    soundBtn.setAttribute('aria-label', label);
    soundBtn.setAttribute('title', label);
    soundBtn.setAttribute('aria-pressed', String(!muted));
  }

  function toast(message: string): void {
    toastEl.textContent = message;
    toastEl.classList.add('is-open');
    window.clearTimeout(popTimer);
    popTimer = window.setTimeout(() => toastEl.classList.remove('is-open'), 2200);
  }

  function spawnPop(holeRoot: HTMLElement, text: string, cls = ''): void {
    const pop = document.createElement('span');
    pop.className = `pop ${cls}`.trim();
    pop.textContent = text;
    holeRoot.appendChild(pop);
    pop.addEventListener('animationend', () => pop.remove(), { once: true });
    window.setTimeout(() => pop.remove(), 950);
  }

  function shakeBoard(): void {
    if (reducedMotion) return;
    if (typeof boardEl.animate === 'function') {
      boardEl.animate(
        [
          { transform: 'translate(0, 0)' },
          { transform: 'translate(-7px, 2px)' },
          { transform: 'translate(6px, -2px)' },
          { transform: 'translate(-3px, 1px)' },
          { transform: 'translate(0, 0)' },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    }
  }

  // ---------- persistence ----------
  function persistSave(): void {
    const payload: SavedWhack = { best, bestCombo };
    saveStore.save(SAVE_SLOT, payload);
  }

  function savePrefs(): void {
    const prefs: Prefs = { theme, muted };
    saveStore.save(PREFS_SLOT, prefs);
  }

  // ---------- modal ----------
  function openModal(): void {
    setText(modalScoreEl, formatNumber(state.score));
    setText(modalComboEl, `×${state.bestCombo}`);
    const isNewBest = state.score > 0 && state.score >= best;
    setText(
      modalSummaryEl,
      `命中 ${state.hits} 只 · 溜走 ${state.escaped} 只 · 累计得分 ${formatNumber(state.score)}${isNewBest ? ' · 新纪录！' : ` · 历史最高 ${formatNumber(best)} 分`}`,
    );
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- event handling ----------
  function applyEvents(events: readonly EventWhack[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'hit': {
          sfx.play(ev.kind === 'gold' ? 'gold' : 'hit', {
            semitone: ev.kind === 'gold' ? 0 : Math.min(10, Math.max(0, ev.combo - 1)),
          });
          if (ev.combo >= 3 && ev.combo % 3 === 0) sfx.play('combo', { delay: 0.05 });
          const hole = holes[ev.hole]?.root;
          if (hole) {
            pulseClass(hole, 'is-hit');
            spawnPop(hole, `+${ev.gained}`, ev.kind === 'gold' ? 'is-gold' : '');
          }
          pulseClass(scoreEl, 'is-bumped');
          if (ev.combo >= 2) pulseClass(comboEl, 'is-bumped');
          hapticCue('hit');
          if (state.score > best) best = state.score;
          if (state.combo > bestCombo) bestCombo = state.combo;
          persistSave();
          break;
        }
        case 'bomb': {
          sfx.play('bomb');
          const hole = holes[ev.hole]?.root;
          if (hole) {
            pulseClass(hole, 'is-hit');
            hole.classList.add('is-bombed');
            window.setTimeout(() => hole.classList.remove('is-bombed'), 380);
            spawnPop(hole, `-${ev.penalty}`, 'is-bad');
          }
          shakeBoard();
          hapticCue('warning');
          if (state.combo === 0) pulseClass(comboEl, 'is-bumped');
          persistSave();
          break;
        }
        case 'escape': {
          sfx.play('escape');
          const hole = holes[ev.hole]?.root;
          if (hole) spawnPop(hole, '溜了', 'is-dim');
          break;
        }
        case 'miss': {
          sfx.play('miss');
          break;
        }
        case 'gameover': {
          sfx.play('over');
          if (state.score > 0 && state.score > bestAtRoundStart) {
            sfx.play('record', { delay: 0.24 });
            hapticCue('record');
          }
          persistSave();
          const snapshot = round;
          window.setTimeout(() => {
            if (round === snapshot && state.status === 'over' && !dialog.isOpen) openModal();
          }, 420);
          break;
        }
        case 'spawn':
        case 'invalid':
          break;
      }
    }
  }

  // ---------- actions ----------
  function getWhackResult(hole: number): void {
    if (state.status === 'over' || dialog.isOpen) return;
    const hadCritter = state.active.some((c) => c.hole === hole);
    const res = kernelWhack.dispatch(state, { type: 'hit', hole });
    const invalid = res.events.some((e) => e.type === 'invalid');
    state = res.state;
    if (invalid) {
      if (!hadCritter) {
        sfx.play('miss');
        hapticCue('tap');
      }
      return;
    }
    applyEvents(res.events);
    renderHud();
    renderBoard();
  }

  function newRound(): void {
    round++;
    bestAtRoundStart = best;
    state = kernelWhack.createInitialState(newSeed(), options);
    lastTickSec = -1;
    lastScore = -1;
    lastBest = -1;
    lastCombo = -1;
    lastTimeText = '';
    lastPct = -1;
    for (const el of holes) {
      el.root.classList.remove('is-hit', 'is-bombed', 'is-hurry');
      el.root.querySelectorAll('.pop').forEach((node) => node.remove());
    }
    closeModal();
    renderHud();
    renderTimer();
    renderBoard();
    sfx.play('click');
  }

  function setMuted(next: boolean): void {
    muted = next;
    sfx.setMuted(muted, { silent: true });
    reflectSoundUi();
    savePrefs();
    sfx.play('click');
  }

  function setTheme(next: ThemeName): void {
    theme = next;
    applyTheme(theme);
    applyThemeColor();
    savePrefs();
    sfx.play('click');
  }

  // ---------- input ----------
  // Act on pointerdown for snappy hits; keyboard-triggered clicks have detail === 0.
  boardEl.addEventListener('pointerdown', (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.hole') : null;
    if (!target) return;
    event.preventDefault();
    sfx.unlock();
    getWhackResult(Number(target.dataset.hole));
  });

  boardEl.addEventListener('click', (event) => {
    if (event.detail !== 0) return; // pointer clicks were already handled above
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.hole') : null;
    if (!target) return;
    sfx.unlock();
    getWhackResult(Number(target.dataset.hole));
  });

  // ---------- UI bindings ----------
  restartBtn.addEventListener('click', () => {
    sfx.unlock();
    newRound();
  });
  modalRestartBtn.addEventListener('click', () => {
    sfx.unlock();
    newRound();
  });
  soundBtn.addEventListener('click', () => {
    sfx.unlock();
    setMuted(!muted);
  });
  themeBtn.addEventListener('click', () => {
    sfx.unlock();
    setTheme(nextTheme(theme));
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, passive: true });

  // ---------- boot UI ----------
  reflectSoundUi();
  renderHud();
  renderTimer();
  renderBoard();
  if (state.holes >= 12) toast('12 洞模式：手要快，眼睛要更尖');

  // ---------- main loop ----------
  const loop = new GameLoop(
    {
      update(dtMs) {
        if (state.status !== 'playing') return;
        const res = kernelWhack.tick!(state, dtMs);
        if (res.state === state) return;
        state = res.state;
        applyEvents(res.events);
      },
      render() {
        renderTimer();
        renderHud();
        renderBoard();
        if (state.status === 'playing') {
          const remainingMs = Math.max(0, state.durationMs - state.elapsedMs);
          if (remainingMs <= 5000 && remainingMs > 0) {
            const sec = Math.ceil(remainingMs / 1000);
            if (sec !== lastTickSec) {
              lastTickSec = sec;
              sfx.play('tick');
            }
          }
        }
      },
      onError(error) {
        console.error(`[${brand.id}] loop error`, error);
      },
    },
    { fixedStepMs: 1000 / 60 },
  );
  loop.start();
  bindVisibilityPause(loop);
}