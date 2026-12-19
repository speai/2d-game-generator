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
  kernelMatch3,
  normalizeConfigMatch3,
  type ConfigMatch3,
  type StateMatch3,
} from '@games/kernel-match3';

export type GameMatch3Options = ConfigMatch3;

export interface BootMatch3Config {
  brand: BrandConfig;
  game?: GameMatch3Options;
}

const COLOR_NAMES = ['', '珊瑚圆', '琥珀方', '薄荷三角', '晴空六边', '紫晶星', '玫瑰水滴'];

export function bootMatch3({ brand, game }: BootMatch3Config): void {
  const cfg = normalizeConfigMatch3(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `match3:best:${cfg.size}:${cfg.colors}:${cfg.moves}:${cfg.target}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const boardEl = $('#board');
  const scoreEl = $('#score');
  const movesEl = $('#moves');
  const bestEl = $('#best');
  const goalBar = $('#goal-bar');
  const goalFill = $('#goal-fill');
  const goalText = $('#goal-text');
  const statusEl = $('#status');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateMatch3 = kernelMatch3.createInitialState(newSeed(), cfg);
  let cells: HTMLButtonElement[] = [];
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let dailyDay: string | null = null;
  let runId = '';
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;
  const dailySalt = `match3:${cfg.size}:${cfg.colors}:${cfg.moves}:${cfg.target}`;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  // ---------- rendering ----------

  function buildBoard(): void {
    boardEl.style.setProperty('--cols', String(state.size));
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < state.size * state.size; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3cell';
      btn.dataset.i = String(i);
      const gem = document.createElement('span');
      gem.className = 'm3gem';
      btn.appendChild(gem);
      btn.addEventListener('click', () => onCellClick(i));
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function cellLabel(i: number, v: number): string {
    const r = Math.floor(i / state.size) + 1;
    const c = (i % state.size) + 1;
    return `第 ${r} 行第 ${c} 列 ${COLOR_NAMES[v] ?? '宝石'}`;
  }

  function render(): void {
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const v = state.board[i] as number;
      const cls = `m3cell m3c${v}${state.selected === i ? ' is-selected' : ''}`;
      if (el.className !== cls) el.className = cls;
      const gem = el.firstElementChild as HTMLElement;
      const gcls = `m3gem m3gem--c${v}`;
      if (gem.className !== gcls) gem.className = gcls;
      const label = cellLabel(i, v);
      if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
      el.setAttribute('aria-pressed', String(state.selected === i));
    }
    setText(scoreEl, String(state.score));
    setText(movesEl, String(state.movesLeft));
    setText(bestEl, String(best));
    const pct = Math.max(0, Math.min(100, Math.round((state.score / state.target) * 100)));
    if (goalFill) (goalFill as HTMLElement).style.width = `${pct}%`;
    if (goalBar) goalBar.setAttribute('aria-valuenow', String(pct));
    setText(goalText, `目标 ${state.target} · ${pct}%`);
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
    if (state.status === 'won') setText(statusEl, dailyDay ? '每日挑战达成！' : '目标达成！');
    else if (state.status === 'lost') setText(statusEl, '步数用完了');
    else if (state.selected !== null) setText(statusEl, '再点一颗相邻宝石交换');
    else setText(statusEl, `目标 ${state.target} 分 · 还剩 ${state.movesLeft} 步`);
    statusEl.dataset.state = state.status;
  }

  // ---------- flow ----------

  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日挑战，回到随机对局', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日挑战 · ${formatDayLabel(today)} · ${cfg.size}×${cfg.size}`, 1800);
  }

  function recordDailyWin(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('match3', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'desc');
    const out = submitScore(
      board,
      { id: runId || `r-${newSeed().toString(36)}`, score: Math.round(state.score), at: Date.now(), label: `${cfg.size}×${cfg.size}` },
      10,
    );
    store.save(boardSlot, out.board);

    const sSlot = streakSlot('match3');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('match3'), null));
    const list = recentDays(streak, day, 7);
    modalDays.innerHTML = list
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function handleEnd(kind: 'won' | 'lost'): void {
    if (roundEnded) return;
    roundEnded = true;
    if (kind === 'won') recordDailyWin();
    else dailyResult = null;
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      sfx.play(kind === 'won' ? 'win' : 'over');
      if (kind === 'won' && best > bestAtStart && state.score === best) sfx.play('record', { delay: 0.22 });
      if (kind === 'won') {
        setText(modalEyebrow, 'GOAL CLEAR');
        setText(modalTitle, dailyResult ? '每日挑战完成！' : '目标达成！');
        setText(modalText, `用 ${cfg.moves - state.movesLeft} 步达标 · 最高连锁 ×${state.bestCascade} · 消除 ${state.cleared} 颗`);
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
      } else {
        setText(modalEyebrow, 'NO MOVES');
        setText(modalTitle, '步数用完了');
        setText(modalText, `差 ${Math.max(0, state.target - state.score)} 分达标 · 消除 ${state.cleared} 颗 · 最高连锁 ×${state.bestCascade}`);
        modalDaily.hidden = true;
        modalDays.hidden = true;
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      render();
      dialog.open();
    }, 520);
  }

  function onCellClick(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelMatch3.dispatch(state, { type: 'tap', index });
    if (res.events.length === 1 && res.events[0]?.type === 'invalid') return;
    state = res.state;
    let swapPair: [number, number] | null = null;
    let cleared = false;
    let cascadeMax = 0;
    let ended: 'won' | 'lost' | null = null;
    for (const ev of res.events) {
      if (ev.type === 'select') {
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'deselect') {
        sfx.play('click');
      } else if (ev.type === 'mismatch') {
        sfx.play('mismatch');
        hapticCue('warning');
        render();
        pulseClass(cells[ev.a] as HTMLButtonElement, 'is-shake');
        pulseClass(cells[ev.b] as HTMLButtonElement, 'is-shake');
        return;
      } else if (ev.type === 'swap') {
        swapPair = [ev.a, ev.b];
        sfx.play('place');
      } else if (ev.type === 'clear') {
        cleared = true;
        cascadeMax = Math.max(cascadeMax, ev.cascade);
        if (ev.cascade === 1) sfx.play('match');
        else sfx.play('combo', { delay: 0.05 * (ev.cascade - 1) });
        if (ev.cascade >= 2) hapticCue('combo');
      } else if (ev.type === 'shuffle') {
        chrome.toast('没有可消除的组合了，已自动重排', 1400);
      } else if (ev.type === 'win') {
        ended = 'won';
      } else if (ev.type === 'lose') {
        ended = 'lost';
      }
    }
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
    render();
    if (swapPair) {
      pulseClass(cells[swapPair[0]] as HTMLButtonElement, 'is-pop');
      pulseClass(cells[swapPair[1]] as HTMLButtonElement, 'is-pop');
    }
    if (cleared) {
      pulseClass(boardEl, 'is-cascade');
      pulseClass(scoreEl, 'is-bumped');
      if (cascadeMax >= 2) chrome.toast(`连锁 ×${cascadeMax}！`, 900);
    }
    if (ended) handleEnd(ended);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    bestAtStart = best;
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, dailySalt) : newSeed();
    state = kernelMatch3.createInitialState(seed, cfg);
    buildBoard();
    render();
    chrome.toast(
      `${cfg.size}×${cfg.size} · ${cfg.colors} 色 · ${cfg.moves} 步 · 目标 ${cfg.target} 分${dailyDay ? ' · 每日挑战' : ''}`,
      1900,
    );
  }

  // ---------- bindings ----------

  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'r' || k === 'R') {
      newGame();
      return;
    }
    if (!k.startsWith('Arrow')) return;
    const active = document.activeElement as HTMLElement | null;
    if (!active || !active.classList.contains('m3cell')) return;
    e.preventDefault();
    const i = Number(active.dataset.i ?? '-1');
    if (i < 0) return;
    const r = Math.floor(i / state.size);
    const c = i % state.size;
    let nr = r;
    let nc = c;
    if (k === 'ArrowUp') nr = Math.max(0, r - 1);
    else if (k === 'ArrowDown') nr = Math.min(state.size - 1, r + 1);
    else if (k === 'ArrowLeft') nc = Math.max(0, c - 1);
    else if (k === 'ArrowRight') nc = Math.min(state.size - 1, c + 1);
    const next = cells[nr * state.size + nc];
    if (next) next.focus();
  });

  // ---------- boot ----------

  buildBoard();
  render();
  chrome.toast(`${cfg.size}×${cfg.size} · ${cfg.colors} 色 · ${cfg.moves} 步 · 目标 ${cfg.target} 分`, 1900);
}