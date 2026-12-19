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
  dailyScope,
  dailySeed,
  dateKey,
  formatDayLabel,
  leaderboardSlot,
  markDailyDone,
  parseLeaderboard,
  parseStreak,
  recentDays,
  streakSlot,
  submitScore,
} from '@games/level';
import {
  kernelSolitaire,
  normalizeConfigSolitaire,
  cardRank,
  cardSuit,
  isRed,
  isRun,
  foundationCount,
  listFoundationMoves,
  type ConfigSolitaire,
  type MoveSource,
  type MoveTarget,
  type StateSolitaire,
  type Suit,
} from '@games/kernel-solitaire';

export type GameSolitaireOptions = ConfigSolitaire;

export interface BootSolitaireConfig {
  brand: BrandConfig;
  game?: GameSolitaireOptions;
}

type Selection =
  | { kind: 'waste' }
  | { kind: 'tableau'; col: number; index: number }
  | { kind: 'foundation'; suit: Suit };

interface BestRecord {
  moves: number;
  sec: number;
}

const SUIT_GLYPH = ['♠', '♥', '♦', '♣'] as const;
const RANK_LABEL = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function cardLabel(card: number): string {
  return `${SUIT_GLYPH[cardSuit(card)]}${RANK_LABEL[cardRank(card)]}`;
}

export function bootSolitaire({ brand, game }: BootSolitaireConfig): void {
  const cfg = normalizeConfigSolitaire(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `solitaire:best:${cfg.drawCount}`;

  const movesEl = $('#moves');
  const foundEl = $('#found');
  const timeEl = $('#time');
  const stockBtn = $<HTMLButtonElement>('#stock');
  const wasteBtn = $<HTMLButtonElement>('#waste');
  const tableauEl = $('#tableau');
  const wrapEl = $('#sol-wrap');
  const foundEls: HTMLButtonElement[] = [0, 1, 2, 3].map((s) => $(`#f${s}`) as HTMLButtonElement);
  const drawBtn = $<HTMLButtonElement>('#btn-draw');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const collectBtn = $<HTMLButtonElement>('#btn-collect');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  let state: StateSolitaire = kernelSolitaire.createInitialState(newSeed(), cfg);
  let sel: Selection | null = null;
  let startedAt: number | null = null;
  let endedAt: number | null = null;
  let best: BestRecord | null = loadBest();
  let colEls: HTMLDivElement[] = [];
  let dailyDay: string | null = null;
  let runId = '';
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;
  const dailySalt = `solitaire:${cfg.drawCount}`;

  function loadBest(): BestRecord | null {
    const raw = store.load<unknown>(bestSlot, null);
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as { moves?: unknown; sec?: unknown };
    if (typeof r.moves !== 'number' || !Number.isFinite(r.moves) || r.moves <= 0) return null;
    return { moves: r.moves, sec: typeof r.sec === 'number' && Number.isFinite(r.sec) && r.sec >= 0 ? r.sec : 0 };
  }

  function elapsedMs(): number {
    if (startedAt === null) return 0;
    return Math.max(0, (endedAt ?? Date.now()) - startedAt);
  }

  function startTimer(): void {
    if (startedAt === null) startedAt = Date.now();
  }

  // ---------- DOM builders ----------

  function faceEl(card: number, extraClass = ''): HTMLDivElement {
    const el = document.createElement('div');
    el.className = `scard${isRed(card) ? ' is-red' : ''}${extraClass ? ` ${extraClass}` : ''}`;
    const suit = SUIT_GLYPH[cardSuit(card)];
    const rank = RANK_LABEL[cardRank(card)];
    el.innerHTML = `<span class="scard__r">${rank}</span><span class="scard__s">${suit}</span><span class="scard__big">${suit}</span>`;
    el.setAttribute('aria-label', cardLabel(card));
    return el;
  }

  function backEl(extraClass = ''): HTMLDivElement {
    const el = document.createElement('div');
    el.className = `scard is-back${extraClass ? ` ${extraClass}` : ''}`;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  function badge(text: string): HTMLSpanElement {
    const b = document.createElement('span');
    b.className = 'sol-badge';
    b.textContent = text;
    return b;
  }

  // ---------- rendering ----------

  function render(): void {
    // stock
    stockBtn.innerHTML = '';
    stockBtn.classList.toggle('is-empty', state.stock.length === 0);
    if (state.stock.length > 0) {
      stockBtn.appendChild(backEl());
      stockBtn.appendChild(badge(String(state.stock.length)));
      stockBtn.setAttribute('aria-label', `牌堆：点击发牌，剩余 ${state.stock.length} 张`);
    } else if (state.waste.length > 0) {
      const sym = document.createElement('span');
      sym.className = 'sol-recycle';
      sym.textContent = '↻';
      stockBtn.appendChild(sym);
      stockBtn.setAttribute('aria-label', '牌堆已空，点击回收废牌堆');
    } else {
      const sym = document.createElement('span');
      sym.className = 'sol-recycle';
      sym.textContent = '✓';
      stockBtn.appendChild(sym);
      stockBtn.setAttribute('aria-label', '牌堆和废牌堆都已空');
    }

    // waste
    wasteBtn.innerHTML = '';
    const wTop = state.waste.length > 0 ? (state.waste[state.waste.length - 1] as number) : null;
    if (wTop !== null) {
      const selected = sel?.kind === 'waste';
      wasteBtn.appendChild(faceEl(wTop, selected ? 'is-sel' : ''));
      if (state.waste.length > 1) wasteBtn.appendChild(badge(String(state.waste.length)));
      wasteBtn.setAttribute('aria-label', `废牌堆顶牌 ${cardLabel(wTop)}${selected ? '，已选中' : ''}`);
    } else {
      wasteBtn.setAttribute('aria-label', '废牌堆为空');
      wasteBtn.classList.add('is-empty');
    }
    if (wTop !== null) wasteBtn.classList.remove('is-empty');

    // foundations
    for (let suit = 0; suit < 4; suit++) {
      const btn = foundEls[suit] as HTMLButtonElement;
      const pile = state.foundations[suit] as readonly number[];
      btn.innerHTML = '';
      if (pile.length > 0) {
        const selected = sel?.kind === 'foundation' && sel.suit === suit;
        btn.appendChild(faceEl(pile[pile.length - 1] as number, selected ? 'is-sel' : ''));
        btn.setAttribute('aria-label', `${SUIT_GLYPH[suit]} 基础牌堆，顶牌 ${cardLabel(pile[pile.length - 1] as number)}`);
      } else {
        const sym = document.createElement('span');
        sym.className = `sol-suit${suit === 1 || suit === 2 ? ' is-red' : ''}`;
        sym.textContent = SUIT_GLYPH[suit];
        btn.appendChild(sym);
        btn.setAttribute('aria-label', `${SUIT_GLYPH[suit]} 基础牌堆，空`);
      }
    }

    // tableau
    tableauEl.innerHTML = '';
    colEls = [];
    for (let col = 0; col < 7; col++) {
      const colEl = document.createElement('div');
      colEl.className = 'sol-col';
      colEl.dataset.col = String(col);
      const pile = state.tableau[col] as readonly number[];
      const up = state.faceUp[col] as number;
      const downCount = pile.length - up;
      pile.forEach((card, idx) => {
        let el: HTMLElement;
        if (idx < downCount) {
          el = backEl('is-stack');
        } else {
          const selected = sel?.kind === 'tableau' && sel.col === col && idx >= sel.index;
          el = faceEl(card, `is-stack${selected ? ' is-sel' : ''}`);
        }
        el.dataset.idx = String(idx);
        el.style.setProperty('--i', String(idx));
        colEl.appendChild(el);
      });
      tableauEl.appendChild(colEl);
      colEls.push(colEl);
    }

    // stats
    setText(movesEl, String(state.moves));
    setText(foundEl, `${foundationCount(state)} / 52`);
    setText(timeEl, fmtTime(elapsedMs()));
    undoBtn.disabled = state.history.length === 0;

    fit();
  }

  function fit(): void {
    if (colEls.length === 0) return;
    const colW = colEls[0]?.getBoundingClientRect().width ?? 0;
    if (colW <= 0) return;
    const cardH = colW * 1.4;
    const avail = tableauEl.clientHeight;
    const maxLen = Math.max(1, ...state.tableau.map((c) => c.length));
    let step = 0;
    if (maxLen > 1) {
      step = (avail - cardH) / (maxLen - 1);
      step = Math.max(11, Math.min(step, cardH * 0.5));
    }
    tableauEl.style.setProperty('--sol-step', `${step}px`);
    colEls.forEach((el, col) => {
      const n = state.tableau[col]?.length ?? 0;
      el.style.height = `${Math.max(cardH, cardH + Math.max(0, n - 1) * step)}px`;
    });
    // keep top row aligned with the card width
    wrapEl.style.setProperty('--sol-cw', `${colW}px`);
  }

  // ---------- actions ----------

  function clearSelection(): void {
    sel = null;
  }

  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日挑战，回到随机牌局', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日挑战 · ${formatDayLabel(today)} · 发 ${cfg.drawCount} 张`, 1800);
  }

  function recordDailyWin(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const sec = Math.max(0, Math.round(elapsedMs() / 1000));
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('solitaire', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'asc');
    const out = submitScore(
      board,
      { id: runId || `r-${newSeed().toString(36)}`, score: state.moves, at: Date.now(), label: `发${state.drawCount}张 · ${fmtTime(sec)}` },
      10,
    );
    store.save(boardSlot, out.board);

    const sSlot = streakSlot('solitaire');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('solitaire'), null));
    const list = recentDays(streak, day, 7);
    modalDays.innerHTML = list
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function onWin(): void {
    endedAt = Date.now();
    const sec = Math.max(0, Math.round(elapsedMs() / 1000));
    const newRecord = !best || state.moves < best.moves || (state.moves === best.moves && sec < best.sec);
    if (newRecord) {
      best = { moves: state.moves, sec };
      store.save(bestSlot, best);
    }
    recordDailyWin();
    sfx.play('win');
    if (newRecord) sfx.play('record', { delay: 0.22 });
    hapticCue('record');
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      setText(modalTitle, dailyResult ? '每日挑战完成！' : '通关啦！');
      setText(modalText, `发 ${state.drawCount} 张 · 用 ${state.moves} 步收齐 52 张牌${newRecord ? ' · 新纪录！' : ''}`);
      setText(modalMoves, String(state.moves));
      setText(modalTime, fmtTime(elapsedMs()));
      setText(modalBest, best ? `${best.moves} 步` : '--');
      if (dailyResult) {
        const rankText = dailyResult.rank ? `今日第 ${dailyResult.rank} 名` : '未进今日榜';
        setText(
          modalDaily,
          `${formatDayLabel(dailyResult.day)} 每日挑战 · ${rankText}${dailyResult.isBest ? ' · 今日最佳！' : ''} · 连续打卡 ${dailyResult.current} 天（最长 ${dailyResult.best} 天）`,
        );
        modalDaily.hidden = false;
        renderDailyDays(dailyResult.day);
      } else {
        modalDaily.hidden = true;
        modalDays.hidden = true;
      }
      dialog.open();
    }, 260);
  }

  function doDraw(): void {
    clearSelection();
    const res = kernelSolitaire.dispatch(state, { type: 'draw' });
    const ev = res.events[0];
    if (!ev || ev.type === 'invalid') {
      sfx.play('bump');
      pulseClass(stockBtn, 'is-shake');
      chrome.toast(ev?.type === 'invalid' && ev.reason === 'finished' ? '这局已经通关啦' : '牌堆和废牌堆都是空的', 1300);
      render();
      return;
    }
    state = res.state;
    startTimer();
    sfx.play(ev.type === 'draw' && ev.recycled ? 'slide' : 'flip');
    hapticCue('tap');
    render();
  }

  function tryMove(from: MoveSource, to: MoveTarget, count?: number): boolean {
    const res = kernelSolitaire.dispatch(state, { type: 'move', from, to, count });
    const ev = res.events[0];
    if (!ev || ev.type === 'invalid') return false;
    state = res.state;
    startTimer();
    if (ev.type === 'move') {
      sfx.play(to.kind === 'foundation' ? 'match' : ev.count > 1 ? 'slide' : 'place');
      if (ev.flipped) window.setTimeout(() => sfx.play('flip'), 90);
      hapticCue(to.kind === 'foundation' ? 'hit' : 'select');
    }
    render();
    if (state.status === 'won') onWin();
    return true;
  }

  function selectionToSource(s: Selection): MoveSource {
    if (s.kind === 'waste') return { kind: 'waste' };
    if (s.kind === 'foundation') return { kind: 'foundation', suit: s.suit };
    return { kind: 'tableau', col: s.col };
  }

  function selectionCount(s: Selection): number {
    if (s.kind !== 'tableau') return 1;
    return (state.tableau[s.col]?.length ?? 0) - s.index;
  }

  function onStockClick(): void {
    sfx.unlock();
    doDraw();
  }

  function onWasteClick(): void {
    sfx.unlock();
    if (sel) {
      clearSelection();
      sfx.play('click');
      render();
      return;
    }
    if (state.waste.length === 0) {
      doDraw();
      return;
    }
    sel = { kind: 'waste' };
    sfx.play('select');
    hapticCue('select');
    render();
  }

  function onFoundationClick(suit: Suit): void {
    sfx.unlock();
    if (sel) {
      if (sel.kind === 'foundation' && sel.suit === suit) {
        clearSelection();
        sfx.play('click');
        render();
        return;
      }
      const ok = tryMove(selectionToSource(sel), { kind: 'foundation' }, selectionCount(sel));
      if (!ok) {
        sfx.play('bump');
        pulseClass(foundEls[suit] as HTMLButtonElement, 'is-shake');
      }
      clearSelection();
      render();
      return;
    }
    const pile = state.foundations[suit] as readonly number[];
    if (pile.length > 0) {
      sel = { kind: 'foundation', suit };
      sfx.play('select');
      render();
    }
  }

  function onColumnClick(col: number, idx: number): void {
    sfx.unlock();
    const colEl = colEls[col];
    const pile = state.tableau[col] as readonly number[];
    const up = state.faceUp[col] as number;
    const downCount = pile.length - up;

    if (sel) {
      if (sel.kind === 'tableau' && sel.col === col) {
        clearSelection();
        sfx.play('click');
        render();
        return;
      }
      const ok = tryMove(selectionToSource(sel), { kind: 'tableau', col }, selectionCount(sel));
      if (!ok) {
        sfx.play('bump');
        if (colEl) pulseClass(colEl, 'is-shake');
      }
      clearSelection();
      render();
      return;
    }

    if (idx < 0 || idx < downCount) return;
    const cards = pile.slice(idx);
    if (!isRun(cards)) {
      sfx.play('warn');
      if (colEl) pulseClass(colEl, 'is-shake');
      chrome.toast('这组牌不是连续顺子，只能从顺子的第一张开始拿', 1400);
      return;
    }
    sel = { kind: 'tableau', col, index: idx };
    sfx.play('select');
    hapticCue('select');
    render();
  }

  function doUndo(): void {
    sfx.unlock();
    clearSelection();
    const res = kernelSolitaire.dispatch(state, { type: 'undo' });
    if (res.events[0]?.type === 'invalid') {
      sfx.play('bump');
      pulseClass(undoBtn, 'is-shake');
      chrome.toast('没有可以撤销的步骤', 1200);
      return;
    }
    state = res.state;
    if (state.status !== 'won') endedAt = null;
    sfx.play('undo');
    hapticCue('tap');
    render();
  }

  function doCollect(): void {
    sfx.unlock();
    clearSelection();
    let count = 0;
    for (let guard = 0; guard < 40; guard++) {
      const options = listFoundationMoves(state);
      const pick = options[0];
      if (!pick) break;
      const res = kernelSolitaire.dispatch(state, { type: 'move', from: pick.from, to: { kind: 'foundation' } });
      const ev = res.events[0];
      if (!ev || ev.type === 'invalid') break;
      state = res.state;
      count++;
    }
    if (count === 0) {
      sfx.play('bump');
      pulseClass(collectBtn, 'is-shake');
      chrome.toast('现在没有能直接收进基础牌堆的牌', 1300);
      return;
    }
    startTimer();
    sfx.play(count >= 4 ? 'combo' : 'match');
    hapticCue('hit');
    render();
    if (state.status === 'won') onWin();
  }

  function newGame(): void {
    dialog.close();
    clearSelection();
    startedAt = null;
    endedAt = null;
    best = loadBest();
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, dailySalt) : newSeed();
    state = kernelSolitaire.createInitialState(seed, cfg);
    render();
  }

  // ---------- bindings ----------

  stockBtn.addEventListener('click', onStockClick);
  wasteBtn.addEventListener('click', onWasteClick);
  foundEls.forEach((btn, suit) => btn.addEventListener('click', () => onFoundationClick(suit as Suit)));
  tableauEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const colEl = target?.closest<HTMLElement>('.sol-col');
    if (!colEl || !tableauEl.contains(colEl)) return;
    const col = Number(colEl.dataset.col);
    if (!Number.isInteger(col) || col < 0 || col > 6) return;
    const cardEl = target?.closest<HTMLElement>('.scard');
    const idx = cardEl && colEl.contains(cardEl) ? Number(cardEl.dataset.idx ?? -1) : -1;
    onColumnClick(col, Number.isInteger(idx) ? idx : -1);
  });
  drawBtn.addEventListener('click', onStockClick);
  undoBtn.addEventListener('click', doUndo);
  collectBtn.addEventListener('click', doCollect);
  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('resize', () => {
    window.requestAnimationFrame(() => fit());
  });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => fit());
    ro.observe(tableauEl);
  }
  window.setInterval(() => {
    const t = fmtTime(elapsedMs());
    if (timeEl.textContent !== t) setText(timeEl, t);
  }, 250);

  // ---------- boot ----------

  newGame();
}