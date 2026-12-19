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
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createStateLaser,
  dispatchLaser,
  laserScore,
  normalizeConfigLaser,
  traceLaser,
  type LaserEvent,
  type LaserLevel,
  type StateLaser,
} from '@games/kernel-laser';
import { bindGridClicks, buildButtonGrid, setClasses } from '@games/grid-ui';

export interface GameLaserOptions {
  level?: LaserLevel;
}

export interface BootLaserConfig {
  brand: BrandConfig;
  game?: GameLaserOptions;
}

const LEVEL_LABEL: Record<LaserLevel, string> = { easy: '轻松', normal: '标准', hard: '挑战' };

function arrowFor(dr: number, dc: number): string {
  if (dr === -1) return '↑';
  if (dr === 1) return '↓';
  if (dc === -1) return '←';
  return '→';
}

export function bootLaser({ brand, game }: BootLaserConfig): void {
  const cfg = normalizeConfigLaser(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'mystery' });
  const bestSlot = `laser:best:${cfg.level}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0 ? Math.floor(loadedBest) : 0;

  const boardEl = $('#board');
  const statusEl = $('#status');
  const movesEl = $('#st-moves');
  const hintsEl = $('#st-hints');
  const mirrorsEl = $('#st-mirrors');
  const bestEl = $('#st-best');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const newBtn = $<HTMLButtonElement>('#btn-new');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalHints = $('#modal-hints');
  const modalScore = $('#modal-score');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateLaser = createStateLaser(newSeed(), cfg);
  let cells: HTMLButtonElement[][] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    boardEl.style.setProperty('--n', String(state.size));
    cells = buildButtonGrid(boardEl, state.size, state.size, {
      className: 'gl-cell',
      label: (r, c) => `第 ${r + 1} 行第 ${c + 1} 列`,
    });
  }

  function wrongSlotCount(): number {
    return state.slots.filter((s, i) => s.orient !== state.solution[i]).length;
  }

  function render(): void {
    const slotByKey = new Map<string, { orient: string }>();
    for (const s of state.slots) slotByKey.set(`${s.r},${s.c}`, s);
    const beam = traceLaser(state);
    const beamKeys = new Set(beam.cells.map((p) => `${p.r},${p.c}`));
    for (const row of cells) {
      for (const el of row) {
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        const key = `${r},${c}`;
        const slot = slotByKey.get(key);
        const isWall = state.walls[r]?.[c] === true;
        const isSource = state.source.r === r && state.source.c === c;
        const isTarget = state.target.r === r && state.target.c === c;
        const isBeam = beamKeys.has(key);
        setClasses(el, 'gl-cell', {
          'is-wall': isWall,
          'is-source': isSource,
          'is-target': isTarget,
          'is-mirror': !!slot,
          'orient-a': slot?.orient === '/',
          'orient-b': slot?.orient === '\\',
          'is-beam': isBeam && !isWall,
          'is-hit': isTarget && beam.hitTarget,
        });
        el.textContent = isSource ? arrowFor(state.source.dr, state.source.dc) : '';
        const canRotate = !!slot && state.status === 'playing';
        el.disabled = !canRotate;
        el.tabIndex = slot ? 0 : -1;
        let what = '空格';
        if (isWall) what = '固定墙';
        else if (isSource) what = '光源';
        else if (isTarget) what = beam.hitTarget ? '目标，已被光束命中' : '目标';
        else if (slot) what = `镜子，当前朝向${slot.orient === '/' ? '斜杠' : '反斜杠'}`;
        if (isBeam && !isSource && !isTarget) what += '，光束经过';
        el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${what}`);
        if (slot) el.setAttribute('aria-pressed', 'false');
        else el.removeAttribute('aria-pressed');
      }
    }
    boardEl.setAttribute(
      'aria-label',
      `激光反射 ${state.size}×${state.size} 棋盘，${state.slots.length} 面镜子，已转动 ${state.moves} 次`,
    );
  }

  function updateHud(): void {
    setText(movesEl, String(state.moves));
    setText(hintsEl, String(state.hintsUsed));
    setText(mirrorsEl, String(state.slots.length));
    setText(bestEl, best > 0 ? String(best) : '—');
    hintBtn.disabled = state.status !== 'playing' || wrongSlotCount() === 0;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
  }

  function setStatus(): void {
    if (state.status === 'won') {
      setText(statusEl, '光束命中目标！');
    } else if (state.moves === 0 && state.hintsUsed === 0) {
      setText(statusEl, '转动镜子，让光束从光源射中目标');
    } else if (state.hintsUsed > 0 && state.moves === 0) {
      setText(statusEl, `已使用提示 ${state.hintsUsed} 次 · 让光束射中金色目标`);
    } else {
      setText(statusEl, `已转动 ${state.moves} 次 · 让光束射中金色目标`);
    }
  }

  function showWinModal(): void {
    const score = laserScore(state);
    setText(modalEyebrow, 'BEAM LOCKED');
    setText(modalTitle, '光束命中目标！');
    setText(
      modalText,
      `${state.size}×${state.size} · ${LEVEL_LABEL[state.level]} · ${state.hintsUsed > 0 ? `使用提示 ${state.hintsUsed} 次` : '全程未用提示'} · 最佳 ${best > 0 ? best : score}`,
    );
    setText(modalMoves, String(state.moves));
    setText(modalHints, String(state.hintsUsed));
    setText(modalScore, String(score));
    dialog.open();
    sfx.play('record');
    hapticCue('success');
  }

  function sync(events: LaserEvent[]): void {
    let won = false;
    for (const ev of events) {
      if (ev.type === 'rotated') {
        sfx.play('place');
        hapticCue('tap');
      } else if (ev.type === 'hinted') {
        sfx.play('spawn');
        hapticCue('tap');
        chrome.toast(`已摆正第 ${ev.r + 1} 行第 ${ev.c + 1} 列的镜子`, 1400);
      } else if (ev.type === 'reset') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'won') {
        won = true;
        const score = laserScore(state);
        if (score > best) {
          best = score;
          store.save(bestSlot, best);
        }
      }
    }
    render();
    updateHud();
    setStatus();
    if (won) showWinModal();
  }

  function rotateAt(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchLaser(state, { type: 'rotate', r, c });
    if (res.state === state) return;
    state = res.state;
    sync(res.events);
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchLaser(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    sync(res.events);
  }

  function resetPuzzle(): void {
    if (dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchLaser(state, { type: 'reset' });
    if (res.state === state) return;
    state = res.state;
    sync(res.events);
    chrome.toast('已恢复初始摆法', 1200);
  }

  function newGame(): void {
    dialog.close();
    state = createStateLaser(newSeed(), cfg);
    buildBoard();
    render();
    updateHud();
    setStatus();
    chrome.toast(`${state.size}×${state.size} · ${LEVEL_LABEL[state.level]}`, 1500);
  }

  bindGridClicks(boardEl, '.gl-cell', (hit) => rotateAt(hit.r, hit.c));
  hintBtn.addEventListener('click', useHint);
  resetBtn.addEventListener('click', resetPuzzle);
  newBtn.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  buildBoard();
  render();
  updateHud();
  setStatus();
  pulseClass(movesEl, 'is-bumped');
  chrome.toast(`${state.size}×${state.size} · ${LEVEL_LABEL[state.level]}`, 1500);
}