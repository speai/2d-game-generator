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
  ORGANIZE_DIFFICULTIES,
  ORGANIZE_SCENES,
  ORGANIZE_WRONG_PENALTY_MS,
  ORGANIZE_WRONG_POINTS,
  createStateOrganize,
  dispatchOrganize,
  normalizeConfigOrganize,
  organizeRemaining,
  tickOrganize,
  type ConfigOrganize,
  type OrganizeDifficulty,
  type OrganizeEvent,
  type OrganizeScene,
  type StateOrganize,
} from '@games/kernel-organize';

export interface GameOrganizeOptions {
  scene?: OrganizeScene;
  difficulty?: OrganizeDifficulty;
}

export interface BootOrganizeConfig {
  brand: BrandConfig;
  game?: GameOrganizeOptions;
}

const RESULT_PAUSE_MS = 420;

/** Soft accent per bin — generic colors only, matched per scene. */
const BIN_COLORS: Record<OrganizeScene, Record<string, string>> = {
  desk: { write: '#38bdf8', book: '#f59e0b', tool: '#34d399' },
  kitchen: { ware: '#38bdf8', food: '#fb7185', clean: '#a78bfa' },
  wardrobe: { top: '#fb923c', bottom: '#3b82f6', acc: '#ec4899' },
};

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootOrganize({ brand, game }: BootOrganizeConfig): void {
  const cfg: ConfigOrganize = normalizeConfigOrganize(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `organize:best:${cfg.scene}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const shelfEl = $('#shelf');
  const binsEl = $('#bins');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const timeEl = $('#time');
  const bestEl = $('#best');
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

  let state: StateOrganize = createStateOrganize(newSeed(), cfg);
  let itemBtns: HTMLButtonElement[] = [];
  let binBtns: HTMLButtonElement[] = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastSecond = -1;
  let lastTs = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function sceneName(): string {
    return ORGANIZE_SCENES[state.scene].name;
  }

  function diffName(): string {
    return ORGANIZE_DIFFICULTIES[state.difficulty].name;
  }

  function itemLabel(id: string | null): string {
    if (!id) return '';
    return state.items.find((it) => it.id === id)?.label ?? '';
  }

  function binName(id: string): string {
    return state.bins.find((b) => b.id === id)?.name ?? '';
  }

  function totalForBin(binId: string): number {
    return state.items.filter((it) => it.bin === binId).length;
  }

  function placedForBin(binId: string): number {
    let n = 0;
    for (let i = 0; i < state.items.length; i++) if (state.placed[i] === binId) n++;
    return n;
  }

  // ---------- board construction ----------

  function buildBoard(): void {
    shelfEl.innerHTML = '';
    binsEl.innerHTML = '';
    itemBtns = [];
    binBtns = [];
    const itemFrag = document.createDocumentFragment();
    state.items.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'oitem';
      btn.dataset.item = it.id;
      btn.setAttribute('aria-pressed', 'false');
      const label = document.createElement('span');
      label.className = 'oitem__label';
      label.textContent = it.label;
      btn.appendChild(label);
      btn.addEventListener('click', () => onItemClick(it.id));
      itemFrag.appendChild(btn);
      itemBtns[idx] = btn;
    });
    shelfEl.appendChild(itemFrag);

    const binFrag = document.createDocumentFragment();
    state.bins.forEach((bin, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'obin';
      btn.dataset.bin = bin.id;
      btn.style.setProperty('--bin', BIN_COLORS[state.scene][bin.id] ?? '#94a3b8');
      const dot = document.createElement('span');
      dot.className = 'obin__dot';
      dot.setAttribute('aria-hidden', 'true');
      const nm = document.createElement('span');
      nm.className = 'obin__name';
      nm.textContent = bin.name;
      const count = document.createElement('span');
      count.className = 'obin__count';
      count.textContent = `0/${totalForBin(bin.id)}`;
      btn.append(dot, nm, count);
      btn.addEventListener('click', () => onBinClick(bin.id));
      binFrag.appendChild(btn);
      binBtns[idx] = btn;
    });
    binsEl.appendChild(binFrag);
  }

  // ---------- rendering ----------

  function statusText(): string {
    if (state.status === 'done') return state.cleared ? '全部收纳完成！' : '时间到！';
    if (state.selectedId) return `已选中「${itemLabel(state.selectedId)}」，点一个收纳格放进去`;
    return '先点一件物品，再点对应的收纳格';
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(leftEl, String(organizeRemaining(state)));
    setText(timeEl, fmtTime(state.remainingMs));
    setText(bestEl, String(best));
    setText(statusEl, statusText());

    state.items.forEach((it, idx) => {
      const btn = itemBtns[idx];
      if (!btn) return;
      const placed = state.placed[idx] !== null;
      const selected = state.selectedId === it.id;
      btn.classList.toggle('is-placed', placed);
      btn.classList.toggle('is-selected', selected);
      btn.disabled = placed || state.status !== 'playing';
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.setAttribute('aria-label', placed ? `${it.label}（已归位）` : it.label);
    });

    state.bins.forEach((bin, idx) => {
      const btn = binBtns[idx];
      if (!btn) return;
      const countEl = btn.querySelector<HTMLElement>('.obin__count');
      const placed = placedForBin(bin.id);
      const total = totalForBin(bin.id);
      if (countEl) setText(countEl, `${placed}/${total}`);
      btn.classList.toggle('is-ready', state.status === 'playing' && state.selectedId !== null);
      btn.setAttribute('aria-label', `${bin.name}收纳格，已放 ${placed}/${total} 件`);
    });

    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.total = String(state.totalItems);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.selected = state.selectedId ?? '';
    stageEl.dataset.cleared = state.status === 'done' ? (state.cleared ? '1' : '0') : '';
    stageEl.dataset.lastResult = state.last ? (state.last.correct ? 'ok' : 'wrong') : '';
    stageEl.dataset.lastItem = state.last ? state.last.item : '';
    stageEl.dataset.lastBin = state.last ? state.last.bin : '';
    lastSecond = Math.ceil(state.remainingMs / 1000);
  }

  function updateTimer(): void {
    if (state.status !== 'playing') return;
    const sec = Math.ceil(state.remainingMs / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      setText(timeEl, fmtTime(state.remainingMs));
    }
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
  }

  function floatText(btn: HTMLElement, text: string): void {
    const span = document.createElement('span');
    span.className = 'og-float';
    span.textContent = text;
    btn.appendChild(span);
    window.setTimeout(() => span.remove(), 740);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<OrganizeEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    // Clear any lingering "wrong bin" hint so it never overlaps the result modal.
    document.querySelector('#toast')?.classList.remove('is-open');
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
      render();
    }
    if (ev.cleared) {
      sfx.play('win');
      if (record) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('warning');
    }
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, ev.cleared ? 'ALL TIDY' : 'TIME UP');
      setText(modalTitle, ev.cleared ? '全部收纳完成！' : '时间到！');
      setText(
        modalText,
        `${sceneName()} · ${diffName()} · 收纳 ${ev.correct}/${state.totalItems} 件 · 失误 ${ev.mistakes} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: OrganizeEvent[]): void {
    let doneEv: Extract<OrganizeEvent, { type: 'done' }> | null = null;
    for (const ev of events) {
      if (ev.type === 'select') {
        sfx.play(ev.item ? 'select' : 'click');
        hapticCue('tap');
      } else if (ev.type === 'correct') {
        const itemIdx = state.items.findIndex((it) => it.id === ev.item);
        const binIdx = state.bins.findIndex((b) => b.id === ev.bin);
        sfx.play(ev.points > 100 ? 'combo' : 'match');
        hapticCue('tap');
        const ib = itemBtns[itemIdx];
        const bb = binBtns[binIdx];
        if (ib) pulseClass(ib, 'is-pop');
        if (bb) {
          pulseClass(bb, 'is-bump');
          floatText(bb, `+${ev.points}`);
        }
      } else if (ev.type === 'wrong') {
        const itemIdx = state.items.findIndex((it) => it.id === ev.item);
        const binIdx = state.bins.findIndex((b) => b.id === ev.bin);
        sfx.play('fail');
        hapticCue('warning');
        const ib = itemBtns[itemIdx];
        const bb = binBtns[binIdx];
        if (ib) pulseClass(ib, 'is-shake');
        if (bb) pulseClass(bb, 'is-shake');
        chrome.toast(
          `放错啦：「${itemLabel(ev.item)}」不属于「${binName(ev.bin)}」 · -${ORGANIZE_WRONG_POINTS} 分 / -${ORGANIZE_WRONG_PENALTY_MS / 1000} 秒`,
          1500,
        );
      } else if (ev.type === 'done') {
        doneEv = ev;
      }
    }
    render();
    if (doneEv) handleDone(doneEv);
  }

  function onItemClick(id: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchOrganize(state, { type: 'select', item: id });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function onBinClick(binId: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (!state.selectedId) {
      sfx.play('click');
      chrome.toast('先点一件物品，再点收纳格', 1100);
      return;
    }
    const res = dispatchOrganize(state, { type: 'place', bin: binId });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateOrganize(newSeed(), cfg);
    lastSecond = -1;
    lastTs = 0;
    buildBoard();
    render();
    chrome.toast(`${sceneName()} · ${diffName()}`, 1500);
  }

  // ---------- timer loop ----------

  function frame(ts: number): void {
    window.requestAnimationFrame(frame);
    if (document.hidden) {
      lastTs = 0;
      return;
    }
    if (lastTs === 0) {
      lastTs = ts;
      return;
    }
    const dt = Math.min(250, Math.max(0, ts - lastTs));
    lastTs = ts;
    if (state.status !== 'playing') return;
    const res = tickOrganize(state, dt);
    state = res.state;
    if (res.events.length) handleEvents(res.events);
    else updateTimer();
  }

  document.addEventListener('visibilitychange', () => {
    lastTs = 0;
  });

  // ---------- bindings ----------

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
  });

  // ---------- boot ----------

  newGame();
  window.requestAnimationFrame(frame);
}