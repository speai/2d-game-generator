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
  PEG_GRID,
  createStatePeg,
  dispatchPeg,
  normalizeConfigPeg,
  pegCount,
  pegMoves,
  type PegEvent,
  type PegMove,
  type PegOpening,
  type PegAssist,
  type StatePeg,
} from '@games/kernel-peg';

export interface GamePegOptions {
  opening?: PegOpening;
  assist?: PegAssist;
}

export interface BootPegConfig {
  brand: BrandConfig;
  game?: GamePegOptions;
}

const OPENING_LABEL: Record<PegOpening, string> = { center: '中心开局', top: '顶口开局' };

export function bootPeg({ brand, game }: BootPegConfig): void {
  const cfg = normalizeConfigPeg(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `peg:best:${cfg.opening}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0 ? Math.floor(loadedBest) : 0;

  const boardEl = $('#board');
  const statusEl = $('#status');
  const pegsEl = $('#st-pegs');
  const movesEl = $('#st-moves');
  const bestEl = $('#st-best');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalPegs = $('#modal-pegs');
  const modalMoves = $('#modal-moves');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StatePeg = createStatePeg(cfg);
  let selected: { r: number; c: number } | null = null;
  const holeEls = new Map<string, HTMLButtonElement>();

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  const keyOf = (r: number, c: number): string => `${r},${c}`;

  function buildBoard(): void {
    holeEls.clear();
    boardEl.replaceChildren();
    const frag = document.createDocumentFragment();
    for (let r = 0; r < PEG_GRID; r++) {
      for (let c = 0; c < PEG_GRID; c++) {
        const valid = r >= 2 && r <= 4 || c >= 2 && c <= 4;
        if (!valid) {
          const v = document.createElement('div');
          v.className = 'pg-void';
          v.setAttribute('aria-hidden', 'true');
          frag.append(v);
          continue;
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pg-hole';
        b.dataset.r = String(r);
        b.dataset.c = String(c);
        holeEls.set(keyOf(r, c), b);
        frag.append(b);
      }
    }
    boardEl.append(frag);
  }

  function selectedTargets(): PegMove[] {
    if (!selected) return [];
    return pegMoves(state.cells).filter((m) => m.from.r === selected!.r && m.from.c === selected!.c);
  }

  function render(): void {
    const legal = pegMoves(state.cells);
    const movable = new Set(legal.map((m) => keyOf(m.from.r, m.from.c)));
    const targets = new Set(selectedTargets().map((m) => keyOf(m.to.r, m.to.c)));
    const hint = state.hint;
    const hintOverKey = hint ? keyOf(hint.over.r, hint.over.c) : '';

    for (const [key, el] of holeEls) {
      const r = Number(el.dataset.r);
      const c = Number(el.dataset.c);
      const v = state.cells[r]![c];
      const cls = ['pg-hole'];
      if (v === 1) {
        cls.push('is-peg');
        if (cfg.assist === 'on' && movable.has(key)) cls.push('is-movable');
      }
      if (selected && selected.r === r && selected.c === c) cls.push('is-selected');
      if (targets.has(key)) cls.push('is-target');
      if (hint) {
        if (hint.from.r === r && hint.from.c === c) cls.push('is-hint-from');
        else if (hint.to.r === r && hint.to.c === c) cls.push('is-hint-to');
        else if (hintOverKey === key) cls.push('is-hint-over');
      }
      el.className = cls.join(' ');
      el.setAttribute('aria-pressed', selected && selected.r === r && selected.c === c ? 'true' : 'false');
      const what = v === 1 ? '有棋子' : '空位';
      el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${what}${targets.has(key) ? '，可跳落' : ''}`);
    }

    setText(pegsEl, String(pegCount(state.cells)));
    setText(movesEl, String(state.moves));
    setText(bestEl, best > 0 ? `${best} 子` : '—');
    undoBtn.disabled = state.history.length === 0 || dialog.isOpen;
    undoBtn.setAttribute('aria-disabled', undoBtn.disabled ? 'true' : 'false');
    hintBtn.disabled = state.status !== 'playing' || state.hint !== null || dialog.isOpen;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
  }

  function setStatus(text?: string): void {
    if (text) {
      setText(statusEl, text);
      return;
    }
    if (state.status === 'won') setText(statusEl, '只剩一子 · 完美收局！');
    else if (state.status === 'stuck') setText(statusEl, '没有可跳的步了');
    else if (state.hint) setText(statusEl, '提示已标出 · 点击虚线落点直接跳');
    else if (selected) setText(statusEl, selectedTargets().length > 0 ? '点击高亮落点跳过去' : '这颗棋子暂时跳不了');
    else setText(statusEl, cfg.assist === 'on' ? '点击棋子，再点落点跳过它' : '点击棋子，再点落点跳过它');
  }

  function showEndModal(stuck: boolean): void {
    const pegs = pegCount(state.cells);
    if (best === 0 || pegs < best) {
      best = pegs;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, stuck ? 'NO MOVES' : 'SOLVED');
    setText(modalTitle, stuck ? '无路可走' : '一子定局！');
    setText(
      modalText,
      stuck
        ? `${OPENING_LABEL[cfg.opening]} · 还有 ${pegs} 子在盘上，换条路线再试试。`
        : `${OPENING_LABEL[cfg.opening]} · 走了 ${state.moves} 步 · 只留最后一子！`,
    );
    setText(modalPegs, String(pegs));
    setText(modalMoves, String(state.moves));
    setText(modalBest, best > 0 ? `${best} 子` : '—');
    render();
    dialog.open();
    if (stuck) {
      sfx.play('fail');
      hapticCue('fail');
    } else {
      sfx.play('record');
      hapticCue('combo');
    }
  }

  function react(events: PegEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'moved') {
        sfx.play(ev.pegs <= 3 ? 'match' : 'place');
        hapticCue('step');
      } else if (ev.type === 'undo') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'hint') {
        sfx.play('spawn');
        hapticCue('tap');
        chrome.toast('已标出提示走法', 1100);
      } else if (ev.type === 'won') {
        showEndModal(false);
      } else if (ev.type === 'stuck') {
        showEndModal(true);
      }
    }
  }

  function doMove(from: { r: number; c: number }, to: { r: number; c: number }): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchPeg(state, { type: 'move', from, to });
    if (res.state === state) return;
    state = res.state;
    selected = null;
    react(res.events);
    render();
    if (state.status === 'playing') setStatus();
    else setStatus();
  }

  function onHoleClick(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const v = state.cells[r]![c];
    // A hinted landing spot can be tapped directly.
    if (state.hint && state.hint.to.r === r && state.hint.to.c === c) {
      doMove(state.hint.from, state.hint.to);
      return;
    }
    if (v === 1) {
      if (selected && selected.r === r && selected.c === c) {
        selected = null;
        sfx.play('click');
        render();
        setStatus();
        return;
      }
      selected = { r, c };
      sfx.play('select');
      hapticCue('select');
      render();
      setStatus();
      if (selectedTargets().length === 0) chrome.toast('这颗棋子暂时没有可跳的位置', 1100);
      return;
    }
    // Empty hole: either a valid landing spot for the selection, or deselect.
    if (v === 0 && selected) {
      const ok = selectedTargets().some((m) => m.to.r === r && m.to.c === c);
      if (ok) {
        doMove(selected, { r, c });
        return;
      }
    }
    if (selected) {
      selected = null;
      sfx.play('click');
      render();
      setStatus();
    }
  }

  function undo(): void {
    if (dialog.isOpen || state.history.length === 0) return;
    sfx.unlock();
    const res = dispatchPeg(state, { type: 'undo' });
    if (res.state === state) return;
    state = res.state;
    selected = null;
    react(res.events);
    render();
    setStatus('已悔棋');
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.hint !== null) return;
    sfx.unlock();
    const res = dispatchPeg(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    selected = null;
    react(res.events);
    render();
    setStatus();
  }

  function newGame(): void {
    dialog.close();
    state = createStatePeg(cfg);
    selected = null;
    render();
    setStatus();
    chrome.toast(`${OPENING_LABEL[cfg.opening]} · ${cfg.assist === 'on' ? '可跳标记开' : '可跳标记关'}`, 1500);
  }

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.pg-hole');
    if (!target || !boardEl.contains(target)) return;
    onHoleClick(Number(target.dataset.r), Number(target.dataset.c));
  });
  undoBtn.addEventListener('click', undo);
  hintBtn.addEventListener('click', useHint);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  buildBoard();
  render();
  setStatus();
  pulseClass(movesEl, 'is-bumped');
  chrome.toast(`${OPENING_LABEL[cfg.opening]} · ${cfg.assist === 'on' ? '可跳标记开' : '可跳标记关'}`, 1500);
}