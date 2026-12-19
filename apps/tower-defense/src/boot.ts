import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createStateTower,
  dispatchTower,
  normalizeConfigTower,
  posAt,
  SPOTS,
  GRID_COLS,
  GRID_ROWS,
  type ConfigTower,
  type StateTower,
  type TowerKind,
} from '@games/kernel-tower-defense';

export type GameTowerOptions = ConfigTower;

export interface BootTowerConfig {
  brand: BrandConfig;
  game?: GameTowerOptions;
}

export function bootTower({ brand, game }: BootTowerConfig): void {
  const cfg = normalizeConfigTower(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'battle' });
  const bestSlot = `tower-defense:best:${cfg.difficulty}:${cfg.towers}`;
  let bestScore = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestScore) || bestScore < 0) bestScore = 0;

  const goldEl = $('#gold');
  const livesEl = $('#lives');
  const waveEl = $('#wave');
  const statusEl = $('#status');
  const enemiesEl = $('#enemies');
  const spotsEl = $('#spots');
  const btnArrow = $<HTMLButtonElement>('#kind-arrow');
  const btnCannon = $<HTMLButtonElement>('#kind-cannon');
  const btnStart = $<HTMLButtonElement>('#btn-start');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateTower = createStateTower(cfg, 1);
  let selectedKind: TowerKind = 'arrow';
  let modalShown = false;
  let lastFrame = 0;
  let acc = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  const spotButtons: HTMLButtonElement[] = [];

  function buildSpots(): void {
    spotsEl.innerHTML = '';
    spotButtons.length = 0;
    for (const spot of SPOTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'td-spot';
      btn.dataset.spot = String(spot.id);
      btn.style.left = `${(spot.x / GRID_COLS) * 100}%`;
      btn.style.top = `${(spot.y / GRID_ROWS) * 100}%`;
      btn.addEventListener('click', () => onSpot(spot.id));
      spotsEl.appendChild(btn);
      spotButtons.push(btn);
    }
  }

  function onSpot(spotId: number): void {
    sfx.unlock();
    const existing = state.towers.find((t) => t.spot === spotId);
    if (existing) {
      const res = dispatchTower(state, { type: 'upgrade', spot: spotId });
      if (res.events.some((e) => e.type === 'invalid')) {
        sfx.play('fail');
        chrome.toast((existing as { level?: number }).level ? '该塔已满级' : '金币不足，升级需要 30 金币', 1500);
        return;
      }
      state = res.state;
      sfx.play('success');
      hapticCue('success');
      chrome.toast(`${existing.kind === 'arrow' ? '箭塔' : '炮塔'}升到 2 级`, 1400);
      render();
      return;
    }
    const res = dispatchTower(state, { type: 'build', spot: spotId, kind: selectedKind });
    if (res.events.some((e) => e.type === 'invalid')) {
      sfx.play('fail');
      chrome.toast(selectedKind === 'cannon' && cfg.towers === 'basic' ? '当前配置只允许箭塔' : '金币不足，无法建塔', 1500);
      return;
    }
    state = res.state;
    sfx.play('open');
    hapticCue('tap');
    render();
  }

  function renderEnemies(): void {
    const active = new Set<number>();
    for (const e of state.enemies) {
      active.add(e.id);
      let el = enemiesEl.querySelector<HTMLElement>(`.td-enemy[data-id="${e.id}"]`);
      if (!el) {
        el = document.createElement('div');
        el.className = 'td-enemy';
        el.dataset.id = String(e.id);
        el.innerHTML = '<span class="td-enemy__dot"></span><i class="td-enemy__bar"></i>';
        enemiesEl.appendChild(el);
      }
      const p = posAt(e.dist);
      el.style.left = `${(p.x / GRID_COLS) * 100}%`;
      el.style.top = `${(p.y / GRID_ROWS) * 100}%`;
      const bar = el.querySelector<HTMLElement>('.td-enemy__bar');
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, Math.round((e.hp / e.maxHp) * 100)))}%`;
    }
    for (const el of Array.from(enemiesEl.querySelectorAll<HTMLElement>('.td-enemy'))) {
      if (!active.has(Number(el.dataset.id))) el.remove();
    }
  }

  function renderSpots(): void {
    for (const btn of spotButtons) {
      const id = Number(btn.dataset.spot);
      const tower = state.towers.find((t) => t.spot === id) as (StateTower['towers'][number] & { level?: number }) | undefined;
      btn.classList.toggle('is-built', Boolean(tower));
      btn.classList.toggle('is-level2', Boolean(tower?.level));
      btn.dataset.kind = tower?.kind ?? '';
      btn.innerHTML = tower ? `<span class="td-tower__icon">${tower.kind === 'arrow' ? '🏹' : '💥'}</span><i class="td-tower__lvl">${tower.level ? 'Lv2' : 'Lv1'}</i>` : '<span class="td-tower__plus">＋</span>';
      btn.setAttribute('aria-label', tower ? `第 ${id + 1} 号位 ${tower.kind === 'arrow' ? '箭塔' : '炮塔'} ${tower.level ? '二级' : '一级'}，点击升级` : `第 ${id + 1} 号位 空位，点击建${selectedKind === 'arrow' ? '箭塔' : '炮塔'}`);
    }
  }

  function render(): void {
    setText(goldEl, String(state.gold));
    setText(livesEl, String(state.lives));
    setText(waveEl, `${Math.max(1, state.wave)}/${state.totalWaves}`);
    btnArrow.setAttribute('aria-pressed', String(selectedKind === 'arrow'));
    btnArrow.classList.toggle('is-active', selectedKind === 'arrow');
    btnCannon.hidden = cfg.towers === 'basic';
    btnCannon.setAttribute('aria-pressed', String(selectedKind === 'cannon'));
    btnCannon.classList.toggle('is-active', selectedKind === 'cannon');
    btnArrow.disabled = state.status === 'won' || state.status === 'lost';
    btnCannon.disabled = state.status === 'won' || state.status === 'lost';
    if (state.status === 'idle') {
      btnStart.disabled = false;
      btnStart.textContent = `开始第 ${state.wave + 1} 波`;
      statusEl.textContent = state.wave === 0 ? '先建塔，再开始第 1 波' : `第 ${state.wave} 波已清空，休整后继续`;
    } else if (state.status === 'playing') {
      btnStart.disabled = true;
      btnStart.textContent = `第 ${state.wave} 波进攻中`;
      statusEl.textContent = `剩余怪物 ${state.enemies.length + state.spawnLeft}`;
    } else {
      btnStart.disabled = true;
      btnStart.textContent = state.status === 'won' ? '防线守住了' : '防线失守';
      statusEl.textContent = state.status === 'won' ? '三波全部击退！' : '怪物突破了防线';
    }
    renderSpots();
    renderEnemies();
  }

  function finish(): void {
    if (modalShown) return;
    modalShown = true;
    const won = state.status === 'won';
    let record = false;
    if (state.score > bestScore) {
      bestScore = state.score;
      store.save(bestSlot, bestScore);
      record = true;
    }
    render();
    sfx.play(won ? 'success' : 'fail');
    if (record && won) sfx.play('record', { delay: 0.22 });
    hapticCue(won ? 'success' : 'fail');
    setText(modalEyebrow, won ? 'VICTORY' : 'DEFEAT');
    setText(modalTitle, won ? '三波全部击退！' : '防线被突破了');
    setText(modalText, won ? `剩余生命 ${state.lives} · 金币 ${state.gold}${record ? ' · 新纪录！' : ''}` : `坚持到第 ${state.wave} 波，再调整布防试试。`);
    setText(modalScore, String(state.score));
    setText(modalBest, bestScore > 0 ? String(bestScore) : '—');
    pulseClass(modalScore, 'is-bumped');
    dialog.open();
  }

  function newGame(): void {
    dialog.close();
    state = createStateTower(cfg, 1);
    selectedKind = 'arrow';
    modalShown = false;
    acc = 0;
    lastFrame = 0;
    enemiesEl.innerHTML = '';
    buildSpots();
    render();
    chrome.toast(`${cfg.difficulty === 'easy' ? '简单' : cfg.difficulty === 'hard' ? '困难' : '普通'} · 3 波防守`, 1600);
  }

  function tickFrame(now: number): void {
    if (!lastFrame) lastFrame = now;
    const raw = Math.min(120, now - lastFrame);
    lastFrame = now;
    if (state.status === 'playing') {
      acc += raw;
      while (acc >= 50 && state.status === 'playing') {
        acc -= 50;
        const res = dispatchTower(state, { type: 'tick', dtMs: 50 });
        state = res.state;
        for (const ev of res.events) {
          if (ev.type === 'kill') sfx.play('hit');
          else if (ev.type === 'leak') {
            sfx.play('fail');
            hapticCue('fail');
          } else if (ev.type === 'wave-clear') {
            sfx.play('success');
            chrome.toast(`第 ${ev.wave} 波清空 · 奖励 12 金币`, 1600);
          } else if (ev.type === 'won' || ev.type === 'lost') {
            finish();
          }
        }
      }
      render();
    }
    requestAnimationFrame(tickFrame);
  }

  btnArrow.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('click');
    selectedKind = 'arrow';
    render();
  });
  btnCannon.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('click');
    selectedKind = 'cannon';
    render();
  });
  btnStart.addEventListener('click', () => {
    sfx.unlock();
    const res = dispatchTower(state, { type: 'start' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    sfx.play('select');
    acc = 0;
    lastFrame = 0;
    render();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (document.activeElement === btnStart || document.activeElement === document.body) e.preventDefault();
    }
  });

  newGame();
  requestAnimationFrame(tickFrame);
}