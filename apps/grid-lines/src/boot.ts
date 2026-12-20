import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  LINE_COLORS,
  LINE_LEVEL_TARGET,
  createStateLines,
  dispatchLines,
  normalizeConfigLines,
  type ConfigLines,
  type LineMode,
  type LineSize,
  type LinesEvent,
  type StateLines,
} from '@games/kernel-lines';

export interface GameLinesOptions {
  size?: LineSize;
  mode?: LineMode;
}

export interface BootLinesConfig {
  brand: BrandConfig;
  game?: GameLinesOptions;
}

const RESULT_PAUSE_MS = 440;
const STATUS_DEFAULT = '落子成五连即可消除 · 连击加倍';
const COLOR_NAMES = ['', '珊瑚', '琥珀', '翡翠', '湖蓝'];

export function bootLines({ brand, game }: BootLinesConfig): void {
  const cfg: ConfigLines = normalizeConfigLines(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `lines:best:${cfg.size}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const boardEl = $('#board');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const linesEl = $('#lines');
  const chainEl = $('#chain');
  const bestEl = $('#best');
  const curDot = $('#cur-dot');
  const nextDot = $('#next-dot');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateLines = createStateLines(newSeed(), cfg);
  let cellEls: HTMLButtonElement[][] = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';
  let lastPoints = 0;
  let lastLines = 0;
  let lastChain = 0;
  let lastPlace: { r: number; c: number } | null = null;
  let pendingFloats: Array<{ r: number; c: number; text: string }> = [];
  let pendingPops: Array<{ r: number; c: number }> = [];
  let pendingFlash = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function filledCount(): number {
    let n = 0;
    for (const row of state.board) for (const v of row) if (v > 0) n++;
    return n;
  }

  function modeLabel(): string {
    return state.mode === 'level' ? `闯关 · ${state.targetLines} 线过关` : '无尽模式';
  }

  function cellAria(r: number, c: number): string {
    const v = state.board[r][c];
    return v > 0 ? `${COLOR_NAMES[v]}方块，第 ${r + 1} 行第 ${c + 1} 列` : `空位，第 ${r + 1} 行第 ${c + 1} 列`;
  }

  function setDot(el: HTMLElement, color: number): void {
    el.classList.remove('gl-dot--1', 'gl-dot--2', 'gl-dot--3', 'gl-dot--4');
    el.classList.add(`gl-dot--${Math.min(LINE_COLORS, Math.max(1, color))}`);
  }

  function buildBoard(): void {
    boardEl.innerHTML = '';
    boardEl.style.setProperty('--n', String(state.size));
    cellEls = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.size; r++) {
      const rowEls: HTMLButtonElement[] = [];
      for (let c = 0; c < state.size; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gl-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.color = '0';
        btn.addEventListener('click', () => onCell(r, c));
        frag.appendChild(btn);
        rowEls.push(btn);
      }
      cellEls.push(rowEls);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const filled = filledCount();
    setText(scoreEl, String(state.score));
    setText(linesEl, state.mode === 'level' ? `${state.lines}/${state.targetLines}` : String(state.lines));
    setText(chainEl, `x${state.chain}`);
    setText(bestEl, String(best));
    setText(statusEl, statusText);
    setDot(curDot, state.current);
    setDot(nextDot, state.next);
    curDot.dataset.color = String(state.current);
    nextDot.dataset.color = String(state.next);
    curDot.setAttribute('aria-label', `当前颜色：${COLOR_NAMES[state.current]}`);
    nextDot.setAttribute('aria-label', `下一颗颜色：${COLOR_NAMES[state.next]}`);

    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const v = state.board[r][c];
        const btn = cellEls[r]?.[c];
        if (!btn) continue;
        btn.dataset.color = String(v);
        btn.classList.toggle('is-empty', v === 0);
        btn.disabled = v !== 0 || state.status !== 'playing';
        btn.setAttribute('aria-label', cellAria(r, c));
      }
    }

    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.lines = String(state.lines);
    stageEl.dataset.targetLines = String(state.targetLines);
    stageEl.dataset.chain = String(state.chain);
    stageEl.dataset.bestChain = String(state.bestChain);
    stageEl.dataset.cleared = String(state.cleared);
    stageEl.dataset.moves = String(state.moves);
    stageEl.dataset.filled = String(filled);
    stageEl.dataset.current = String(state.current);
    stageEl.dataset.next = String(state.next);
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' && state.clearedLevel ? '1' : '0';
    stageEl.dataset.best = String(best);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(lastPoints);
    stageEl.dataset.lastLines = String(lastLines);
    stageEl.dataset.lastChain = String(lastChain);
  }

  function applyEffects(): void {
    const pops = pendingPops;
    const floats = pendingFloats;
    const flash = pendingFlash;
    pendingPops = [];
    pendingFloats = [];
    pendingFlash = false;
    for (const p of pops) {
      const el = cellEls[p.r]?.[p.c];
      if (el) pulseClass(el, 'is-pop');
    }
    for (const f of floats) {
      const el = cellEls[f.r]?.[f.c];
      if (!el) continue;
      const span = document.createElement('span');
      span.className = 'gl-float';
      span.textContent = f.text;
      el.appendChild(span);
      window.setTimeout(() => span.remove(), 780);
    }
    if (flash) {
      boardEl.classList.add('is-flash');
      window.setTimeout(() => boardEl.classList.remove('is-flash'), 300);
    }
  }

  function finish(events: LinesEvent[]): void {
    if (roundEnded) return;
    roundEnded = true;
    const wonEv = events.find((e) => e.type === 'won');
    const won = Boolean(wonEv) && state.clearedLevel;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    lastEvent = won ? 'won' : 'over';
    statusText = won ? `闯关成功！得分 ${state.score}` : `本局结束 · 得分 ${state.score}`;
    sfx.play(won ? 'win' : 'over');
    hapticCue(won ? 'success' : 'warning');
    if (record) sfx.play('record', { delay: 0.24 });
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      if (won) {
        setText(modalEyebrow, 'LEVEL CLEAR');
        setText(modalTitle, '闯关成功！');
        setText(
          modalText,
          `${state.size}×${state.size} 棋盘 · 完成 ${state.lines}/${state.targetLines} 线 · 用了 ${state.moves} 手 · 最高连击 x${state.bestChain}${record ? ' · 新纪录！' : ''}`,
        );
      } else {
        setText(modalEyebrow, 'BOARD FULL');
        setText(modalTitle, '棋盘满了！');
        if (state.mode === 'level') {
          setText(
            modalText,
            `${state.size}×${state.size} 棋盘 · 闯关只完成 ${state.lines}/${state.targetLines} 线 · 消除 ${state.cleared} 颗 · 最高连击 x${state.bestChain}${record ? ' · 新纪录！' : ''}`,
          );
        } else {
          setText(
            modalText,
            `${state.size}×${state.size} 棋盘 · 无尽模式 · 消除 ${state.lines} 线 / ${state.cleared} 颗 · 最高连击 x${state.bestChain}${record ? ' · 新纪录！' : ''}`,
          );
        }
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: LinesEvent[]): void {
    let ended = false;
    for (const ev of events) {
      if (ev.type === 'place') {
        lastEvent = 'place';
        lastPlace = { r: ev.r, c: ev.c };
        pendingPops.push({ r: ev.r, c: ev.c });
        sfx.play('place');
        hapticCue('tap');
      } else if (ev.type === 'clear') {
        lastEvent = 'clear';
        lastPoints = ev.points;
        lastLines = ev.lines;
        lastChain = ev.chain;
        pendingFlash = true;
        if (lastPlace) pendingFloats.push({ r: lastPlace.r, c: lastPlace.c, text: `+${ev.points}` });
        sfx.play(ev.chain > 1 ? 'combo' : 'match');
        hapticCue(ev.chain > 1 ? 'combo' : 'tap');
        statusText = `消除 ${ev.lines} 线 ${ev.cells.length} 颗 +${ev.points} 分${ev.chain > 1 ? ` · 连击 x${ev.chain}` : ''}`;
        if (ev.chain > 1) chrome.toast(`连击 x${ev.chain} · +${ev.points} 分`, 1300);
      } else if (ev.type === 'won' || ev.type === 'over') {
        ended = true;
      }
    }
    if (!ended && !events.some((e) => e.type === 'clear')) {
      statusText = `落在 第 ${lastPlace ? lastPlace.r + 1 : '?'} 行第 ${lastPlace ? lastPlace.c + 1 : '?'} 列 · 下一颗 ${COLOR_NAMES[state.next]}`;
    }
    if (ended) finish(events);
  }

  function onCell(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchLines(state, { type: 'place', r, c });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    render();
    applyEffects();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateLines(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    lastPoints = 0;
    lastLines = 0;
    lastChain = 0;
    lastPlace = null;
    pendingFloats = [];
    pendingPops = [];
    pendingFlash = false;
    buildBoard();
    render();
    chrome.toast(
      `${state.size}×${state.size} 棋盘 · ${modeLabel()} · 目标 ${LINE_LEVEL_TARGET} 线`,
      1600,
    );
  }

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    }
  });

  newGame();
}