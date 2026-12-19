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
  createStateSpot,
  dispatchSpot,
  normalizeConfigSpot,
  spotCandidate,
  spotScene,
  spotScore,
  SPOT_HEIGHT,
  SPOT_WIDTH,
  type ConfigSpot,
  type SpotCommand,
  type SpotCount,
  type SpotSceneId,
  type StateSpot,
} from '@games/kernel-spot';
import { spotSceneSvg } from './art';

export interface GameSpotOptions {
  scene?: SpotSceneId;
  spots?: SpotCount;
}

export interface BootSpotConfig {
  brand: BrandConfig;
  game?: GameSpotOptions;
}

export function bootSpot({ brand, game }: BootSpotConfig): void {
  const cfg: ConfigSpot = normalizeConfigSpot(game);
  const scene = spotScene(cfg);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `spot:best:${cfg.scene}:${cfg.spots}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest >= 0 ? loadedBest : 0;
  let bestAtStart = best;

  const leftPanel = $('#panel-left');
  const rightPanel = $('#panel-right');
  const artLeft = $('#art-left');
  const artRight = $('#art-right');
  const ringsLeft = $('#rings-left');
  const ringsRight = $('#rings-right');
  const statusEl = $('#spot-status');
  const foundEl = $('#st-found');
  const missesEl = $('#st-misses');
  const scoreEl = $('#st-score');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalMisses = $('#modal-misses');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateSpot = createStateSpot(newSeed(), cfg);
  let hintId: string | null = null;
  let winTimer: number | undefined;
  let winToken = 0;
  let wrongTimer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function updateHud(): void {
    setText(foundEl, `${state.found.length}/${state.selected.length}`);
    setText(missesEl, String(state.misses));
    setText(scoreEl, String(spotScore(state)));
  }

  function renderRings(): void {
    for (const container of [ringsLeft, ringsRight]) {
      container.replaceChildren();
    }
    const addRing = (id: string, hint: boolean): void => {
      const c = spotCandidate(cfg, id);
      if (!c) return;
      for (const container of [ringsLeft, ringsRight]) {
        const ring = document.createElement('span');
        ring.className = hint ? 'spot-ring spot-ring--hint' : 'spot-ring';
        ring.dataset.ring = id;
        ring.style.left = `${(c.x / SPOT_WIDTH) * 100}%`;
        ring.style.top = `${(c.y / SPOT_HEIGHT) * 100}%`;
        container.append(ring);
      }
    };
    if (hintId && !state.found.includes(hintId)) addRing(hintId, true);
    for (const id of state.found) addRing(id, false);
  }

  function renderArt(): void {
    artLeft.innerHTML = spotSceneSvg(cfg.scene, 'left', state.selected);
    artRight.innerHTML = spotSceneSvg(cfg.scene, 'right', state.selected);
    renderRings();
  }

  function flashWrong(): void {
    for (const panel of [leftPanel, rightPanel]) {
      panel.classList.remove('is-wrong');
      void panel.offsetWidth;
      panel.classList.add('is-wrong');
    }
    if (wrongTimer !== undefined) window.clearTimeout(wrongTimer);
    wrongTimer = window.setTimeout(() => {
      wrongTimer = undefined;
      for (const panel of [leftPanel, rightPanel]) panel.classList.remove('is-wrong');
    }, 320);
  }

  function flashHit(): void {
    for (const panel of [leftPanel, rightPanel]) {
      panel.classList.remove('is-hit');
      void panel.offsetWidth;
      panel.classList.add('is-hit');
    }
    window.setTimeout(() => {
      for (const panel of [leftPanel, rightPanel]) panel.classList.remove('is-hit');
    }, 420);
  }

  function showWinModal(record: boolean): void {
    const score = spotScore(state);
    const perfect = state.misses === 0;
    setText(modalEyebrow, perfect ? 'PERFECT EYE' : score >= 800 ? 'SHARP EYE' : 'ALL FOUND');
    setText(modalTitle, perfect ? '一处不落' : '全部找到了');
    setText(
      modalText,
      `${scene.name} · ${state.selected.length} 处不同 · ${perfect ? '零失误！' : `失误 ${state.misses} 次`}${record ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(score));
    setText(modalMisses, String(state.misses));
    setText(modalBest, String(best));
    dialog.open();
    sfx.play(perfect || record ? 'record' : 'success');
    hapticCue(perfect ? 'combo' : 'success');
  }

  function run(cmd: SpotCommand): void {
    if (dialog.isOpen || state.status === 'won') return;
    sfx.unlock();
    const res = dispatchSpot(state, cmd);
    if (res.state === state) return;
    state = res.state;
    let won = false;
    let record = false;

    for (const ev of res.events) {
      if (ev.type === 'found') {
        hintId = null;
        sfx.play('match');
        hapticCue('tap');
        flashHit();
        setText(statusEl, `找到了 ${state.found.length}/${state.selected.length} 处`);
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'miss') {
        sfx.play('mismatch');
        hapticCue('fail');
        flashWrong();
        setText(statusEl, '这里没有不同，再仔细看看');
      } else if (ev.type === 'hint') {
        hintId = ev.id;
        sfx.play('spawn');
        setText(statusEl, '提示已标出 · 扣 80 分');
      } else if (ev.type === 'won') {
        won = true;
        const score = spotScore(state);
        if (score > best) {
          best = score;
          record = best > bestAtStart;
          store.save(bestSlot, best);
        }
        setText(statusEl, '全部找到了！');
      }
    }

    renderRings();
    updateHud();

    if (won) {
      winToken += 1;
      const token = winToken;
      if (winTimer !== undefined) window.clearTimeout(winTimer);
      winTimer = window.setTimeout(() => {
        winTimer = undefined;
        if (token !== winToken) return;
        showWinModal(record);
      }, 560);
    }
  }

  function onPanelClick(panel: HTMLElement, e: MouseEvent): void {
    if (dialog.isOpen || state.status === 'won') return;
    const rect = panel.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * SPOT_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * SPOT_HEIGHT;
    run({ type: 'click', x, y });
  }

  function newGame(): void {
    winToken += 1;
    if (winTimer !== undefined) {
      window.clearTimeout(winTimer);
      winTimer = undefined;
    }
    if (wrongTimer !== undefined) {
      window.clearTimeout(wrongTimer);
      wrongTimer = undefined;
    }
    dialog.close();
    hintId = null;
    bestAtStart = best;
    state = createStateSpot(newSeed(), cfg);
    for (const panel of [leftPanel, rightPanel]) panel.classList.remove('is-wrong', 'is-hit');
    renderArt();
    updateHud();
    setText(statusEl, '点击右图中不一样的地方');
    chrome.toast(`${scene.name} · ${cfg.spots} 处不同`, 1600);
  }

  leftPanel.addEventListener('click', (e) => onPanelClick(leftPanel, e));
  rightPanel.addEventListener('click', (e) => onPanelClick(rightPanel, e));
  hintBtn.addEventListener('click', () => {
    if (dialog.isOpen) return;
    run({ type: 'hint' });
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  renderArt();
  updateHud();
  setText(statusEl, '点击右图中不一样的地方');
  chrome.toast(`${scene.name} · ${cfg.spots} 处不同`, 1800);
}