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
  createStateHidden,
  dispatchHidden,
  hiddenScore,
  normalizeConfigHidden,
  type ConfigHidden,
  type StateHidden,
} from '@games/kernel-hidden';

export type GameHiddenOptions = ConfigHidden;

export interface BootHiddenConfig {
  brand: BrandConfig;
  game?: GameHiddenOptions;
}

const DECO_DESK = ['📚', '💻', '🖊️', '📐', '☕', '📔', '🪴', '📞', '🗂️', '📎', '🧾', '🕰️', '🖼️', '📦', '🪑', '💡', '🎧', '🔍'];
const DECO_GARAGE = ['🧰', '🚲', '🛞', '🪜', '🛢️', '🔦', '🧱', '🪛', '🪚', '⚙️', '🏍️', '📦', '🪣', '🧯', '🎛️', '🪤'];

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootHidden({ brand, game }: BootHiddenConfig): void {
  const cfg = normalizeConfigHidden(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `gadget-hidden:best:${cfg.scene}:${cfg.items}`;
  let bestScore = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestScore) || bestScore < 0) bestScore = 0;

  const foundEl = $('#found');
  const missesEl = $('#misses');
  const timeEl = $('#time');
  const sceneEl = $('#scene');
  const decoEl = sceneEl.querySelector<HTMLElement>('.hidden-deco') as HTMLElement;
  const itemsEl = $('#items');
  const listEl = $('#checklist');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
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

  let state: StateHidden = createStateHidden(cfg, newSeed());
  let startedAt = Date.now();
  let finishedAt = 0;
  let hintsUsed = 0;
  let modalShown = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildScene(): void {
    sceneEl.dataset.scene = cfg.scene;
    const decoPool = cfg.scene === 'garage' ? DECO_GARAGE : DECO_DESK;
    decoEl.innerHTML = '';
    // Deterministic decorative clutter placed away from item hit targets (pure background).
    decoPool.forEach((glyph, i) => {
      const span = document.createElement('span');
      span.className = 'hidden-deco__item';
      span.textContent = glyph;
      const col = i % 4;
      const row = Math.floor(i / 4);
      span.style.left = `${8 + col * 25 + ((i * 7) % 9)}%`;
      span.style.top = `${10 + row * 24 + ((i * 5) % 8)}%`;
      span.style.transform = `rotate(${(i % 5) * 7 - 14}deg)`;
      span.style.fontSize = `${18 + (i % 3) * 6}px`;
      decoEl.appendChild(span);
    });
    // Extra soft blocks to create visual noise.
    for (let i = 0; i < 8; i++) {
      const block = document.createElement('i');
      block.className = 'hidden-deco__block';
      block.style.left = `${(i * 37 + 11) % 86}%`;
      block.style.top = `${(i * 53 + 17) % 82}%`;
      block.style.width = `${18 + ((i * 11) % 24)}%`;
      block.style.height = `${10 + ((i * 17) % 16)}%`;
      decoEl.appendChild(block);
    }
  }

  function buildItems(): void {
    itemsEl.innerHTML = '';
    for (const item of state.items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hitem${item.found ? ' is-found' : ''}`;
      btn.dataset.id = String(item.id);
      btn.style.left = `${item.x}%`;
      btn.style.top = `${item.y}%`;
      btn.style.setProperty('--tilt', `${((item.id * 37) % 31) - 15}deg`);
      btn.setAttribute('aria-label', item.found ? `已找到${item.name}` : `隐藏物品${item.id + 1}`);
      btn.innerHTML = `<span class="hitem__glyph">${item.glyph}</span>`;
      itemsEl.appendChild(btn);
    }
  }

  function renderList(): void {
    listEl.innerHTML = '';
    for (const item of state.items) {
      const li = document.createElement('li');
      li.className = `hidden-chip${item.found ? ' is-found' : ''}`;
      li.dataset.key = item.key;
      li.innerHTML = `<span class="hidden-chip__glyph">${item.glyph}</span><span>${item.name}</span>`;
      listEl.appendChild(li);
    }
  }

  function render(): void {
    setText(foundEl, `${state.found}/${state.total}`);
    setText(missesEl, String(state.mistakes));
    setText(timeEl, fmtTime((finishedAt || Date.now()) - startedAt));
    hintBtn.disabled = state.status !== 'playing' || state.found >= state.total;
    for (const el of Array.from(itemsEl.querySelectorAll<HTMLButtonElement>('.hitem'))) {
      const item = state.items.find((i) => i.id === Number(el.dataset.id));
      el.classList.toggle('is-found', Boolean(item?.found));
      el.classList.toggle('is-hint', Boolean(item?.found) === false && el.classList.contains('is-hint'));
    }
    for (const li of Array.from(listEl.querySelectorAll<HTMLElement>('.hidden-chip'))) {
      const item = state.items.find((i) => i.key === li.dataset.key);
      li.classList.toggle('is-found', Boolean(item?.found));
    }
  }

  function finish(): void {
    if (modalShown) return;
    modalShown = true;
    finishedAt = Date.now();
    const score = hiddenScore(state);
    let record = false;
    if (score > bestScore) {
      bestScore = score;
      store.save(bestSlot, bestScore);
      record = true;
    }
    render();
    sfx.play('success');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    setText(modalEyebrow, 'ALL FOUND');
    setText(modalTitle, '全部找齐！');
    setText(modalText, `用时 ${fmtTime(finishedAt - startedAt)} · 失误 ${state.mistakes} 次 · 提示 ${hintsUsed} 次${record ? ' · 新纪录！' : ''}`);
    setText(modalScore, String(score));
    setText(modalBest, bestScore > 0 ? String(bestScore) : '—');
    pulseClass(modalScore, 'is-bumped');
    dialog.open();
  }

  function actFind(id: number): void {
    const item = state.items.find((i) => i.id === id);
    if (!item || item.found) return;
    const res = dispatchHidden(state, { type: 'find', id });
    state = res.state;
    sfx.play('match');
    hapticCue('success');
    const el = itemsEl.querySelector<HTMLElement>(`.hitem[data-id="${id}"]`);
    if (el) {
      el.classList.remove('is-hint');
      el.classList.add('is-found');
    }
    pulseClass(foundEl, 'is-bumped');
    render();
    if (res.events.some((e) => e.type === 'won')) finish();
  }

  function actMiss(): void {
    if (state.status !== 'playing') return;
    const res = dispatchHidden(state, { type: 'miss' });
    state = res.state;
    sfx.play('fail');
    hapticCue('fail');
    pulseClass(missesEl, 'is-bumped');
    render();
  }

  function useHint(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const remaining = state.items.find((i) => !i.found);
    if (!remaining) return;
    hintsUsed += 1;
    actMiss();
    const el = itemsEl.querySelector<HTMLElement>(`.hitem[data-id="${remaining.id}"]`);
    if (el) {
      el.classList.add('is-hint');
      window.setTimeout(() => el.classList.remove('is-hint'), 1400);
    }
    sfx.play('select');
    chrome.toast(`提示：${remaining.name} 在闪烁的位置`, 1600);
  }

  function newGame(): void {
    dialog.close();
    modalShown = false;
    hintsUsed = 0;
    finishedAt = 0;
    startedAt = Date.now();
    state = createStateHidden(cfg, newSeed());
    buildItems();
    renderList();
    render();
    chrome.toast(`${cfg.scene === 'garage' ? '车库' : '书桌'} · 找出 ${cfg.items} 件隐藏物品`, 1600);
  }

  sceneEl.addEventListener('click', (e) => {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const target = (e.target as HTMLElement).closest<HTMLElement>('.hitem');
    if (target) {
      const id = Number(target.dataset.id);
      const item = state.items.find((i) => i.id === id);
      if (!item || item.found) return;
      actFind(id);
      return;
    }
    actMiss();
  });

  hintBtn.addEventListener('click', () => useHint());
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.setInterval(() => {
    if (state.status === 'playing') setText(timeEl, fmtTime(Date.now() - startedAt));
  }, 500);

  buildScene();
  newGame();
}