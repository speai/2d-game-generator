import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  prefersReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createStateStack,
  dispatchStack,
  normalizeConfigStack,
  type StackDifficulty,
  type StackEvent,
  type StackStyle,
  type StateStack,
} from '@games/kernel-stack';

export interface GameStackOptions {
  difficulty?: string;
  blockStyle?: string;
}

export interface BootStackConfig {
  brand: BrandConfig;
  game?: GameStackOptions;
}

const DIFF_LABEL: Record<StackDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const STYLE_LABEL: Record<StackStyle, string> = { solid: '实心', prism: '棱镜' };

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function formatScore(n: number): string {
  return String(Math.max(0, Math.floor(n)));
}

export function bootStack({ brand, game }: BootStackConfig): void {
  const cfg = normalizeConfigStack(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `stack:best:${cfg.difficulty}:${cfg.blockStyle}`;
  const rawBest = store.load<unknown>(bestSlot, 0);
  let best = typeof rawBest === 'number' && Number.isFinite(rawBest) && rawBest > 0 ? Math.floor(rawBest) : 0;
  let bestAtStart = best;
  const reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const worldEl = $('#world');
  const blocksEl = $('#blocks');
  const movingEl = $('#moving');
  const popEl = $('#pop');
  const burstEl = $('#burst');
  const tipEl = $('#tip');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const dropBtn = $<HTMLButtonElement>('#btn-drop');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateStack = createStateStack(cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let burstTimer: number | undefined;
  let metrics = { w: 0, h: 0, bh: 36, shift: 0 };

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  stageEl.dataset.style = cfg.blockStyle;
  stageEl.dataset.difficulty = cfg.difficulty;

  function measure(): void {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    const bh = Math.max(20, Math.min(clamp(w * 0.16, 22, 54), Math.max(20, h / 5)));
    const shift = Math.max(0, (state.blocks.length + 1) * bh + 16 - h);
    metrics = { w, h, bh, shift };
  }

  function toneFor(index: number): string {
    // Warm-first palette for the default ember theme, drifting through cool hues as the tower grows.
    return String((26 + index * 29) % 360);
  }

  function makeBlockEl(opts: {
    x: number;
    w: number;
    h: number;
    bottom: number;
    tone: string;
    perfect?: boolean;
    base?: boolean;
  }): HTMLDivElement {
    const el = document.createElement('div');
    el.className = `stack-block${opts.base ? ' is-base' : ''}${opts.perfect ? ' is-perfect' : ''}`;
    el.style.left = `${opts.x}%`;
    el.style.width = `${opts.w}%`;
    el.style.height = `${Math.max(4, opts.h)}px`;
    el.style.bottom = `${opts.bottom}px`;
    el.style.setProperty('--tone', opts.tone);
    return el;
  }

  function renderAll(): void {
    measure();
    const { bh, shift } = metrics;
    worldEl.style.transform = `translateY(${Math.round(shift)}px)`;
    blocksEl.replaceChildren();
    state.blocks.forEach((b, i) => {
      blocksEl.appendChild(
        makeBlockEl({
          x: b.x,
          w: b.w,
          h: bh - 3,
          bottom: i * bh + 1,
          tone: toneFor(i),
          perfect: b.perfect,
          base: i === 0,
        }),
      );
    });
    movingEl.replaceChildren();
    if (state.status === 'playing') {
      movingEl.appendChild(
        makeBlockEl({
          x: state.moving.x,
          w: state.moving.w,
          h: bh - 3,
          bottom: state.blocks.length * bh + 1,
          tone: toneFor(state.blocks.length),
        }),
      );
    }
    stageEl.dataset.drops = String(state.drops);
    stageEl.dataset.blocks = String(state.blocks.length);
    stageEl.dataset.status = state.status;
    stageEl.classList.toggle('is-over', state.status === 'over');
    stageEl.setAttribute(
      'aria-label',
      `堆叠舞台，已叠 ${state.blocks.length} 块，得分 ${state.score}`,
    );
  }

  function renderMoving(): void {
    const el = movingEl.firstElementChild as HTMLElement | null;
    if (el) el.style.left = `${state.moving.x}%`;
    stageEl.dataset.moving = state.moving.x.toFixed(2);
  }

  function updateStats(): void {
    setText(scoreEl, formatScore(state.score));
    setText(comboEl, `x${state.combo}`);
    setText(bestEl, formatScore(Math.max(best, state.score)));
  }

  function showPop(text: string): void {
    const placed = state.blocks[state.blocks.length - 1];
    if (!placed) return;
    const cx = clamp(placed.x + placed.w / 2, 16, 84);
    popEl.style.left = `${cx}%`;
    popEl.style.bottom = `${(state.blocks.length - 1) * metrics.bh + metrics.bh + 8}px`;
    setText(popEl, text);
    popEl.classList.remove('is-show');
    void popEl.offsetWidth;
    popEl.classList.add('is-show');
  }

  function flashBurst(): void {
    const placed = state.blocks[state.blocks.length - 1];
    if (!placed) return;
    const cx = placed.x + placed.w / 2;
    const yFromBottom = (state.blocks.length - 0.5) * metrics.bh + metrics.shift;
    const by = clamp(100 - (yFromBottom / Math.max(1, metrics.h)) * 100, 8, 92);
    burstEl.style.setProperty('--bx', `${cx.toFixed(1)}%`);
    burstEl.style.setProperty('--by', `${by.toFixed(1)}%`);
    burstEl.classList.remove('is-on');
    if (!reducedMotion) {
      void burstEl.offsetWidth;
      burstEl.classList.add('is-on');
      if (burstTimer !== undefined) window.clearTimeout(burstTimer);
      burstTimer = window.setTimeout(() => {
        burstTimer = undefined;
        burstEl.classList.remove('is-on');
      }, 460);
    }
  }

  function scheduleEnd(): void {
    const token = ++roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      const record = state.score > bestAtStart && state.score > 0;
      setText(modalTitle, '叠歪啦！');
      setText(
        modalText,
        `叠了 ${state.drops} 块 · 最高连击 x${state.bestCombo} · ${DIFF_LABEL[cfg.difficulty]}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, formatScore(state.score));
      setText(modalBest, formatScore(best));
      dialog.open();
      if (record) sfx.play('record', { delay: 0.2 });
    }, 380);
  }

  function handleEvents(events: StackEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'placed') {
        const prev = state.blocks[state.blocks.length - 2];
        const prevW = prev ? prev.w : ev.overlap;
        tipEl.classList.add('is-hidden');
        renderAll();
        pulseClass(scoreEl, 'is-bumped');
        if (ev.perfect) {
          sfx.play('gold', { semitone: Math.min(ev.combo, 6) * 2 });
          hapticCue(ev.combo >= 2 ? 'combo' : 'success');
          showPop(ev.combo >= 2 ? `完美 +${ev.scoreDelta} · x${ev.combo}` : `完美 +${ev.scoreDelta}`);
          flashBurst();
          setText(
            statusEl,
            ev.combo >= 2 ? `完美连击 x${ev.combo} · 保持住！` : `完美正中 · +${ev.scoreDelta} 分`,
          );
          if (ev.combo >= 2) pulseClass(comboEl, 'is-bumped');
        } else {
          sfx.play('place');
          hapticCue('tap');
          showPop(`+${ev.scoreDelta}`);
          const keptPct = Math.max(1, Math.round((ev.overlap / Math.max(1, prevW)) * 100));
          setText(statusEl, `叠上了 · 保留宽度 ${keptPct}%`);
        }
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
        updateStats();
      } else if (ev.type === 'over') {
        sfx.play('fail');
        hapticCue('fail');
        setText(statusEl, ev.reason === 'miss' ? '完全错开啦！' : '切得太窄，撑不住了！');
        renderAll();
        updateStats();
        scheduleEnd();
      }
    }
  }

  function drop(): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchStack(state, { type: 'drop' });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    if (burstTimer !== undefined) window.clearTimeout(burstTimer);
    burstTimer = undefined;
    dialog.close();
    bestAtStart = best;
    state = createStateStack(cfg);
    tipEl.classList.remove('is-hidden');
    burstEl.classList.remove('is-on');
    popEl.classList.remove('is-show');
    setText(statusEl, '移动方块对准下方 · 点按落下');
    renderAll();
    updateStats();
    chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${STYLE_LABEL[cfg.blockStyle]} · 点按舞台落下`, 1600);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status !== 'playing' || dialog.isOpen) return;
        const res = dispatchStack(state, { type: 'tick', ms: dtMs });
        if (res.state !== state) state = res.state;
      },
      render: () => {
        if (state.status === 'playing' && !dialog.isOpen) renderMoving();
      },
      onError: (error) => console.error('[stack] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    drop();
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());
  stageEl.addEventListener('click', (e) => e.preventDefault());
  dropBtn.addEventListener('click', () => drop());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (e.repeat) return;
      if (e.code === 'Enter' && document.activeElement === dropBtn) return;
      e.preventDefault();
      drop();
    } else if (e.key === 'r' || e.key === 'R') {
      newGame();
    }
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderAll());
    ro.observe(stageEl);
  }
  window.addEventListener('resize', () => renderAll());

  renderAll();
  updateStats();
  setText(statusEl, '移动方块对准下方 · 点按落下');
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${STYLE_LABEL[cfg.blockStyle]} · 点按舞台落下`, 1800);
}