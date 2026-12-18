import { GameLoop, SaveStore, browserStorage } from '@games/core';
import { $, setText, pulseClass, GameChrome, SynthSfx, newSeed, haptic, type BrandConfig } from '@games/ui';
import {
  kernelSnake,
  normalizeConfigSnake,
  type ConfigSnake,
  type EventSnake,
  type SnakeDir,
  type SnakeSpeed,
  type StateSnake,
} from '@games/kernel-snake';

export type GameSnakeOptions = ConfigSnake;

export interface BootSnakeConfig {
  brand: BrandConfig;
  game?: GameSnakeOptions;
}

const SPEED_LABEL: Record<SnakeSpeed, string> = { slow: '慢速', normal: '标准', fast: '快速' };

function dirFromSwipe(dx: number, dy: number): SnakeDir | null {
  if (Math.hypot(dx, dy) < 20) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function bootSnake({ brand, game }: BootSnakeConfig): void {
  const cfg = normalizeConfigSnake(game);
  const store = new SaveStore(browserStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new SynthSfx();
  const bestSlot = `snake:best:${cfg.size}:${cfg.speed}:${cfg.wrap ? 1 : 0}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const boardEl = $('#board');
  const gridEl = $('#grid');
  const tipEl = $('#start-tip');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const lenEl = $('#len');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');

  let state: StateSnake = kernelSnake.createInitialState(newSeed(), cfg);
  let started = false;
  let cells: HTMLElement[] = [];
  let prevRoles: Uint8Array = new Uint8Array(0);
  let dieTimer: number | undefined;
  let roundToken = 0;

  const chrome = new GameChrome({
    brand,
    store,
    bridge: {
      onRestart: () => newGame(),
      onMute: (muted) => {
        sfx.muted = muted;
      },
    },
  });
  sfx.muted = chrome.muted;

  // ---------- simulation loop ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      onError: (error) => console.error('[snake] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function stepSim(dtMs: number): void {
    if (state.status !== 'playing') return;
    const res = kernelSnake.tick!(state, dtMs);
    const changed = res.events.length > 0;
    state = res.state;
    if (!changed) return;

    for (const ev of res.events as readonly EventSnake[]) {
      if (ev.type === 'eat') {
        sfx.tone(680, 60, { type: 'sine', gain: 0.05, slideTo: 940 });
        haptic(6);
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
      } else if (ev.type === 'die') {
        handleDie();
        break;
      }
    }
    renderDiff();
    updateStats(true);
  }

  function handleDie(): void {
    loop.stop();
    sfx.fail();
    haptic(30);
    pulseClass(boardEl, 'is-shake');
    const token = roundToken;
    if (dieTimer !== undefined) window.clearTimeout(dieTimer);
    dieTimer = window.setTimeout(() => {
      dieTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      setText(modalText, `本局得分 ${state.score} · 长度 ${state.body.length}`);
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      openModal();
    }, 480);
  }

  // ---------- rendering ----------

  function buildGrid(size: number): void {
    gridEl.style.setProperty('--n', String(size));
    gridEl.innerHTML = '';
    cells = [];
    const total = size * size;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const cell = document.createElement('i');
      cell.className = 'sq';
      frag.appendChild(cell);
      cells.push(cell);
    }
    gridEl.appendChild(frag);
    prevRoles = new Uint8Array(total);
  }

  function renderDiff(): void {
    const total = state.size * state.size;
    const roles = new Uint8Array(total);
    const body = state.body;
    for (let i = body.length - 1; i >= 0; i--) roles[body[i] as number] = 1;
    const headIdx = body[0] as number;
    roles[headIdx] = 2;
    if (state.food >= 0) roles[state.food] = 3;

    for (let i = 0; i < total; i++) {
      const role = roles[i] as number;
      if (role === prevRoles[i]) continue;
      prevRoles[i] = role;
      const el = cells[i] as HTMLElement;
      el.className = role === 0 ? 'sq' : role === 1 ? 'sq is-body' : role === 2 ? 'sq is-head' : 'sq is-food';
      if (role === 2) el.dataset.dir = state.dir;
      else if (el.dataset.dir !== undefined) delete el.dataset.dir;
    }
    const headEl = cells[headIdx] as HTMLElement;
    if (headEl.dataset.dir !== state.dir) headEl.dataset.dir = state.dir;
  }

  function updateStats(bump = false): void {
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(lenEl, String(state.body.length));
    if (bump) {
      pulseClass(scoreEl, 'is-bumped');
      pulseClass(lenEl, 'is-bumped');
    }
  }

  function openModal(): void {
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal(): void {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  // ---------- flow ----------

  function ensureStarted(): void {
    if (started) return;
    started = true;
    tipEl.classList.add('is-hidden');
    loop.start();
  }

  function newGame(): void {
    roundToken++;
    loop.stop();
    if (dieTimer !== undefined) window.clearTimeout(dieTimer);
    dieTimer = undefined;
    closeModal();
    started = false;
    tipEl.classList.remove('is-hidden');
    state = kernelSnake.createInitialState(newSeed(), cfg);
    buildGrid(state.size);
    renderDiff();
    updateStats();
  }

  function turn(dir: SnakeDir): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    ensureStarted();
    const res = kernelSnake.dispatch(state, { type: 'turn', dir });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    sfx.tone(460, 26, { type: 'square', gain: 0.02 });
    haptic(3);
  }

  // ---------- input ----------

  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;

  boardEl.addEventListener('pointerdown', (e) => {
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    try {
      boardEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  });
  boardEl.addEventListener('pointerup', (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    const dir = dirFromSwipe(e.clientX - startX, e.clientY - startY);
    if (dir) turn(dir);
  });
  boardEl.addEventListener('pointercancel', () => {
    pointerId = null;
  });

  document.querySelectorAll<HTMLButtonElement>('.dpad__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.dir as SnakeDir | undefined;
      if (dir) turn(dir);
    });
  });

  window.addEventListener('keydown', (e) => {
    const map: Record<string, SnakeDir> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };
    const dir = map[e.key] ?? map[e.key.toLowerCase()];
    if (dir) {
      e.preventDefault();
      turn(dir);
      return;
    }
    if (e.key.toLowerCase() === 'r') newGame();
  });

  modalRestart.addEventListener('click', () => {
    sfx.click();
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildGrid(state.size);
  renderDiff();
  updateStats();
  chrome.toast(`${cfg.size}×${cfg.size} · ${SPEED_LABEL[cfg.speed]} · ${cfg.wrap ? '穿墙模式' : '撞墙结束'}`, 1800);
}