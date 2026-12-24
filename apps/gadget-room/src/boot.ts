import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  GADGET_ROOM_THEMES,
  createStateGadgetRoom,
  dispatchGadgetRoom,
  gadgetRoomDef,
  gadgetRoomScoreSummary,
  type ActionGadgetRoom,
  type ConfigGadgetRoom,
  type EventGadgetRoom,
  type RoomHotspotDef,
  type StateGadgetRoom,
} from '@games/kernel-gadget-room';

export type GameGadgetRoomOptions = Partial<ConfigGadgetRoom>;

export interface BootGadgetRoomConfig {
  brand: BrandConfig;
  game?: GameGadgetRoomOptions;
}

interface BestRecord {
  score: number;
  escaped: number;
  chaptersInRun: number;
}

const THEME_ORDER = ['manor', 'greenhouse', 'station'] as const;
const CHAPTER_LABELS = ['第一间', '第二间', '第三间'] as const;
const KIND_ARIA: Record<RoomHotspotDef['kind'], string> = {
  pickup: '可拾取',
  clue: '线索',
  use: '需要物品',
  door: '出口',
};
const DEFAULT_TIP = '选物品后再点场景，或点另一件物品尝试组合';

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  return { score: Math.round(o.score), escaped: num(o.escaped), chaptersInRun: num(o.chaptersInRun) };
}

export function bootGadgetRoom({ brand, game }: BootGadgetRoomConfig): void {
  let config: ConfigGadgetRoom = { ...(game ?? {}) };
  let state: StateGadgetRoom = createStateGadgetRoom(config);
  let hintHotspotId: string | null = null;
  let modalMode: 'chapter' | 'done' = 'chapter';
  let isNewBest = false;
  let lastStory = '';

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector();

  function bestSlotFor(cfg: { theme: string; chapter: number }): string {
    return `gadget-room:best:${cfg.theme}:${cfg.chapter}`;
  }
  let best: BestRecord | null = sanitizeBest(store.load<unknown>(bestSlotFor(state.cfg), null));

  const stageEl = $('#stage');
  const chapterEl = $('#chapter');
  const progressEl = $('#progress');
  const scoreEl = $('#score');
  const mistakesEl = $('#mistakes');
  const roomThemeEl = $('#room-theme');
  const roomChapterEl = $('#room-chapter');
  const dotsEl = $('#chapter-dots');
  const hotspotsEl = $('#hotspots');
  const storyEl = $('.ggr-story');
  const storyMarkEl = $('.ggr-story__mark');
  const storyTextEl = $('#story-text');
  const bagEl = $('#bag');
  const bagTipEl = $('#bag-tip');
  const btnHint = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScoreLabel = $('#modal-score-label');
  const modalBestLabel = $('#modal-best-label');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        newGame();
        return true;
      },
      onTheme: () => {},
    },
  });

  // ---------- modals ----------

  function commitBest(): void {
    const summary = gadgetRoomScoreSummary(state);
    if (!best || summary.score > best.score) {
      best = { score: summary.score, escaped: summary.escaped, chaptersInRun: summary.chaptersInRun };
      store.save(bestSlotFor(state.cfg), best);
      isNewBest = true;
    }
  }

  function showChapterModal(): void {
    const room = gadgetRoomDef(state.theme, state.chapter);
    const theme = GADGET_ROOM_THEMES[state.theme];
    modalMode = 'chapter';
    setText(modalEyebrow, `ROOM ESCAPED · +${state.lastGain}`);
    setText(modalTitle, `逃出「${room.name}」`);
    setText(
      modalText,
      `${theme.name} · ${CHAPTER_LABELS[state.chapter - 1]}｜本间 +${state.lastGain} 分 · 累计 ${state.score} 分 · 失误 ${state.mistakes} 次 · 提示 ${state.hintsUsed} 次｜${state.lastText}`,
    );
    setText(modalScoreLabel, '本间得分');
    setText(modalBestLabel, '累计得分');
    setText(modalScore, String(state.lastGain));
    setText(modalBest, String(state.score));
    setText(modalPrimary, state.chapter < 3 ? `下一间：${theme.chapters[state.chapter]}` : '看总结');
    setText(modalSecondary, '重开本主题');
    if (!dialog.isOpen) dialog.open();
  }

  function showDoneModal(): void {
    const theme = GADGET_ROOM_THEMES[state.theme];
    const summary = gadgetRoomScoreSummary(state);
    modalMode = 'done';
    setText(modalEyebrow, `${isNewBest ? 'NEW BEST · ' : ''}ESCAPE COMPLETE`);
    setText(modalTitle, `逃出${theme.name}`);
    setText(
      modalText,
      `${summary.escaped}/${summary.chaptersInRun} 间全部逃出｜总分 ${summary.score} · 失误 ${summary.mistakes} 次 · 提示 ${summary.hintsUsed} 次｜${theme.subtitle}`,
    );
    setText(modalScoreLabel, '本次总分');
    setText(modalBestLabel, '最佳纪录');
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? `${best.score} 分 · ${best.escaped} 间` : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '换个主题');
    if (!dialog.isOpen) dialog.open();
  }

  // ---------- events ----------

  function handleEvents(events: readonly EventGadgetRoom[]): void {
    for (const ev of events) {
      if (ev.type === 'collect') {
        sfx.play('select');
        pulseClass(bagEl, 'is-pop');
      } else if (ev.type === 'clue') {
        sfx.play('flag');
      } else if (ev.type === 'use') {
        sfx.play('open');
        if (ev.gained) pulseClass(bagEl, 'is-pop');
      } else if (ev.type === 'combine') {
        sfx.play('merge');
        hapticCue('tap');
        pulseClass(bagEl, 'is-pop');
      } else if (ev.type === 'select') {
        sfx.play('click');
      } else if (ev.type === 'hint') {
        hintHotspotId = ev.hotspotId;
        sfx.play('reveal');
      } else if (ev.type === 'escape') {
        sfx.play('success');
        hapticCue('success');
        showChapterModal();
      } else if (ev.type === 'chapter-start') {
        sfx.play('open');
        hintHotspotId = null;
        dialog.close();
        chrome.toast(`${CHAPTER_LABELS[ev.chapter - 1]} · ${ev.name}`, 1800);
      } else if (ev.type === 'done') {
        commitBest();
        if (isNewBest) {
          sfx.play('record');
          hapticCue('record');
        } else {
          sfx.play('win');
          hapticCue('success');
        }
        showDoneModal();
      } else if (ev.type === 'invalid') {
        sfx.play('bump');
        hapticCue('fail');
        const text =
          ev.reason === 'need-item'
            ? '先在背包里选中要用的物品，再点它'
            : ev.reason === 'wrong-item'
              ? '选中的物品好像不对路，换一件试试'
              : ev.reason === 'need-flag'
                ? '现在还不是动它的时候，先找找别的线索'
                : ev.reason === 'missing-item'
                  ? '背包里没有这件物品'
                  : '';
        if (text) chrome.toast(text, 1600);
        if (ev.reason === 'wrong-item' || ev.reason === 'need-item' || ev.reason === 'need-flag') {
          stageEl.classList.remove('is-shake');
          void stageEl.offsetWidth;
          stageEl.classList.add('is-shake');
          window.setTimeout(() => stageEl.classList.remove('is-shake'), 260);
        }
      }
    }
  }

  // ---------- rendering ----------

  function renderHotspots(): void {
    const room = gadgetRoomDef(state.theme, state.chapter);
    const exploring = state.screen === 'exploring';
    hotspotsEl.innerHTML = room.hotspots
      .map((hs) => {
        const done = state.done.includes(hs.id);
        const disabled = !exploring || done;
        const hinted = hintHotspotId === hs.id && !done;
        const ready = exploring && !done && !!hs.requiresItem && state.bag.selected === hs.requiresItem;
        const cls = ['ggr-hot', `ggr-hot--${hs.kind}`, done ? 'is-done' : '', hinted ? 'is-hint' : '', ready ? 'is-ready' : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-hotspot-id="${hs.id}" data-kind="${hs.kind}" data-done="${done ? '1' : '0'}" data-label="${hs.label}" style="left:${hs.x}%;top:${hs.y}%" ${disabled ? 'disabled' : ''} aria-label="${hs.label}，${KIND_ARIA[hs.kind]}${done ? '，已调查' : ''}"><span class="ggr-hot__glyph" aria-hidden="true">${hs.glyph}</span><i class="ggr-hot__check" aria-hidden="true">✓</i></button>`;
      })
      .join('');
  }

  function renderBag(): void {
    const room = gadgetRoomDef(state.theme, state.chapter);
    const owned = room.items.filter((it) => (state.bag.items[it.id] ?? 0) > 0);
    const exploring = state.screen === 'exploring';
    const label = '<span class="ggr-bag__label" aria-hidden="true">背包</span>';
    if (owned.length === 0) {
      bagEl.innerHTML = `${label}<span class="ggr-bag__empty">空空的，先调查场景里的物件</span>`;
      return;
    }
    bagEl.innerHTML =
      label +
      owned
        .map((it) => {
          const count = state.bag.items[it.id] ?? 1;
          const selected = state.bag.selected === it.id;
          return `<button type="button" class="ggr-item${selected ? ' is-selected' : ''}" data-item-id="${it.id}" aria-pressed="${selected ? 'true' : 'false'}" ${exploring ? '' : 'disabled'} aria-label="物品 ${it.name}${selected ? '，已选中' : ''}"><span class="ggr-item__glyph" aria-hidden="true">${it.glyph}</span><span class="ggr-item__name">${it.name}</span>${count > 1 ? `<span class="ggr-item__count">×${count}</span>` : ''}</button>`;
        })
        .join('');
  }

  function syncDataset(): void {
    const room = gadgetRoomDef(state.theme, state.chapter);
    const flags = Object.keys(state.bag.flags).filter((k) => state.bag.flags[k]).join(',');
    stageEl.dataset.phase = state.screen;
    stageEl.dataset.theme = state.theme;
    stageEl.dataset.chapter = String(state.chapter);
    stageEl.dataset.room = state.roomId;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.hints = String(state.hintsUsed);
    stageEl.dataset.escaped = String(state.escaped);
    stageEl.dataset.items = Object.keys(state.bag.items).join(',');
    stageEl.dataset.selected = state.bag.selected ?? '';
    stageEl.dataset.flags = flags;
    stageEl.dataset.done = state.done.join(',');
    stageEl.dataset.hotTotal = String(room.hotspots.length);
    stageEl.dataset.lastGain = String(state.lastGain);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function renderDots(): void {
    dotsEl.innerHTML = [1, 2, 3]
      .map((n) => {
        const done = n < state.chapter && n >= state.cfg.chapter;
        const current = n === state.chapter;
        const cls = current ? 'is-current' : done ? 'is-done' : '';
        return `<i class="ggr-dot ${cls}">${done ? '✓' : n}</i>`;
      })
      .join('');
  }

  function renderAll(): void {
    const room = gadgetRoomDef(state.theme, state.chapter);
    const theme = GADGET_ROOM_THEMES[state.theme];
    stageEl.dataset.theme = state.theme;
    stageEl.dataset.room = state.roomId;
    stageEl.dataset.phase = state.screen;
    setText(chapterEl, `${state.chapter}/3`);
    setText(progressEl, `${state.done.length}/${room.hotspots.length}`);
    setText(scoreEl, String(state.score));
    setText(mistakesEl, String(state.mistakes));
    setText(roomThemeEl, theme.name);
    setText(roomChapterEl, `${CHAPTER_LABELS[state.chapter - 1]} · ${room.name}`);
    setText(storyMarkEl, theme.glyph);
    renderDots();

    if (state.lastText !== lastStory) {
      lastStory = state.lastText;
      setText(storyTextEl, state.lastText);
      storyEl.classList.remove('is-flash');
      void storyEl.offsetWidth;
      storyEl.classList.add('is-flash');
    }

    renderHotspots();
    renderBag();

    if (state.screen !== 'exploring') {
      setText(bagTipEl, state.screen === 'chapter-clear' ? '这间房已经解开' : '所有房间都已逃出');
    } else if (state.bag.selected) {
      const item = room.items.find((i) => i.id === state.bag.selected);
      setText(bagTipEl, `已选中「${item?.name ?? state.bag.selected}」· 点场景使用，或点另一件物品组合`);
    } else {
      setText(bagTipEl, DEFAULT_TIP);
    }
    btnHint.disabled = state.screen !== 'exploring' || dialog.isOpen;
    syncDataset();
  }

  // ---------- flow ----------

  function newGame(override?: Partial<ConfigGadgetRoom>): void {
    config = { ...config, ...(override ?? {}) };
    state = createStateGadgetRoom(config);
    best = sanitizeBest(store.load<unknown>(bestSlotFor(state.cfg), null));
    isNewBest = false;
    hintHotspotId = null;
    lastStory = '';
    dialog.close();
    stageEl.classList.remove('is-shake');
    const room = gadgetRoomDef(state.theme, state.chapter);
    const theme = GADGET_ROOM_THEMES[state.theme];
    chrome.toast(`${theme.name} · ${CHAPTER_LABELS[state.chapter - 1]}「${room.name}」— ${room.subtitle}`, 2400);
    renderAll();
  }

  function act(action: ActionGadgetRoom): void {
    const res = dispatchGadgetRoom(state, action);
    state = res.state;
    if (action.type !== 'hint') hintHotspotId = null;
    handleEvents(res.events);
    renderAll();
  }

  hotspotsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-hotspot-id]');
    if (!btn || btn.disabled) return;
    sfx.unlock();
    act({ type: 'click', hotspotId: btn.dataset.hotspotId! });
  });

  bagEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-item-id]');
    if (!btn || btn.disabled) return;
    sfx.unlock();
    act({ type: 'bag', itemId: btn.dataset.itemId! });
  });

  btnHint.addEventListener('click', () => {
    sfx.unlock();
    if (state.screen !== 'exploring' || dialog.isOpen) return;
    act({ type: 'hint' });
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'chapter') {
      act({ type: 'advance' });
    } else {
      newGame();
    }
  });

  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'chapter') {
      newGame();
    } else {
      const idx = THEME_ORDER.indexOf(state.cfg.theme);
      newGame({ theme: THEME_ORDER[(idx + 1) % THEME_ORDER.length]!, chapter: 'one' });
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || dialog.isOpen) return;
    const k = e.key.toLowerCase();
    if (k === 'h') btnHint.click();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  newGame();
}