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
  kernelLink,
  normalizeConfigLink,
  type ConfigLink,
  type LinkSize,
  type StateLink,
} from '@games/kernel-link';

export type GameLinkOptions = ConfigLink;

export interface BootLinkConfig {
  brand: BrandConfig;
  game?: GameLinkOptions;
}

const SIZE_LABEL: Record<LinkSize, string> = { easy: '轻松 6×8', normal: '标准 8×10', hard: '挑战 8×12' };
const SYMBOLS = ['', '🍎', '🍋', '🍇', '🍓', '🥝', '🍑', '🍍', '🥥', '🍒', '🍊', '🫐', '🥑'];
const SYMBOL_NAMES = ['', '苹果', '柠檬', '葡萄', '草莓', '猕猴桃', '桃子', '菠萝', '椰子', '樱桃', '橙子', '蓝莓', '牛油果'];

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootLink({ brand, game }: BootLinkConfig): void {
  const cfg = normalizeConfigLink(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `link:best:${cfg.size}:${cfg.limitSec}`;
  let bestMs = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMs) || bestMs < 0) bestMs = 0;

  const boardEl = $('#board');
  const leftEl = $('#left');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const shuffleBtn = $<HTMLButtonElement>('#btn-shuffle');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateLink = kernelLink.createInitialState(newSeed(), cfg);
  let cells: HTMLButtonElement[] = [];
  let hintPair: [number, number] | null = null;
  let hintTimer: number | undefined;
  let startedAt: number | null = null;
  let elapsedMs = 0;
  let timerId: number | undefined;
  let dailyDay: string | null = null;
  let runId = '';
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  // ---------- timer ----------

  function shownTime(): string {
    if (cfg.limitSec > 0) return fmtTime(cfg.limitSec * 1000 - elapsedMs);
    return fmtTime(elapsedMs);
  }

  function startTimer(): void {
    if (startedAt !== null || state.status !== 'playing') return;
    startedAt = performance.now() - elapsedMs;
    timerId = window.setInterval(tickTimer, 200);
  }

  function tickTimer(): void {
    if (startedAt === null) return;
    elapsedMs = performance.now() - startedAt;
    if (cfg.limitSec > 0 && elapsedMs >= cfg.limitSec * 1000) {
      elapsedMs = cfg.limitSec * 1000;
      setText(timeEl, '0:00');
      handleTimeout();
      return;
    }
    setText(timeEl, shownTime());
  }

  function stopTimer(): void {
    if (timerId !== undefined) window.clearInterval(timerId);
    timerId = undefined;
    if (startedAt !== null) {
      elapsedMs = Math.min(cfg.limitSec > 0 ? cfg.limitSec * 1000 : Infinity, performance.now() - startedAt);
      startedAt = null;
    }
  }

  // ---------- rendering ----------

  function buildBoard(s: StateLink): void {
    boardEl.style.setProperty('--cols', String(s.cols));
    boardEl.style.setProperty('--rows', String(s.rows));
    boardEl.dataset.size = s.size;
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.rows * s.cols; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ltile';
      btn.dataset.i = String(i);
      btn.addEventListener('click', () => onTileClick(i));
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function tileLabel(s: StateLink, i: number): string {
    const v = s.board[i] as number;
    if (!v) return '空格';
    const r = Math.floor(i / s.cols) + 1;
    const c = (i % s.cols) + 1;
    return `第 ${r} 行第 ${c} 列 ${SYMBOL_NAMES[v] ?? '图案'}`;
  }

  function render(): void {
    const hintA = hintPair ? hintPair[0] : -1;
    const hintB = hintPair ? hintPair[1] : -1;
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const v = state.board[i] as number;
      let cls = 'ltile';
      if (!v) cls += ' is-empty';
      if (state.selected === i) cls += ' is-selected';
      if (i === hintA || i === hintB) cls += ' is-hint';
      if (el.className !== cls) el.className = cls;
      const text = v ? (SYMBOLS[v] as string) : '';
      if (el.textContent !== text) el.textContent = text;
      const label = tileLabel(state, i);
      if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    }
    setText(leftEl, String(state.pairsLeft));
    setText(timeEl, shownTime());
    setText(bestEl, bestMs > 0 ? fmtTime(bestMs) : '--:--');
    if (state.status === 'won') setText(statusEl, '全部消除！');
    else if (state.status === 'lost') setText(statusEl, '时间到');
    else if (state.selected >= 0) setText(statusEl, '再点一个相同图案试试');
    else setText(statusEl, '点两个相同图案，路径最多拐两道弯');
    statusEl.dataset.state = state.status;
    hintBtn.disabled = state.status !== 'playing';
    shuffleBtn.disabled = state.status !== 'playing';
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
  }

  function clearHint(): void {
    if (hintTimer !== undefined) window.clearTimeout(hintTimer);
    hintTimer = undefined;
    if (hintPair) {
      hintPair = null;
      render();
    }
  }

  // ---------- modal & flow ----------

  function closeModal(): void {
    dialog.close();
  }

  function newGame(): void {
    stopTimer();
    elapsedMs = 0;
    clearHint();
    closeModal();
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, `link:${cfg.size}:${cfg.limitSec}`) : newSeed();
    state = kernelLink.createInitialState(seed, cfg);
    buildBoard(state);
    render();
    chrome.toast(
      `${SIZE_LABEL[cfg.size]} · ${cfg.limitSec > 0 ? `限时 ${cfg.limitSec} 秒` : '休闲不限时'}${dailyDay ? ' · 每日挑战' : ''}`,
      1600,
    );
  }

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
    chrome.toast(`每日挑战 · ${formatDayLabel(today)} · ${SIZE_LABEL[cfg.size]}`, 1800);
  }

  function recordDailyWin(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('link', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'asc');
    const out = submitScore(board, { id: runId || `r-${newSeed().toString(36)}`, score: Math.round(elapsedMs), at: Date.now(), label: SIZE_LABEL[cfg.size] }, 10);
    store.save(boardSlot, out.board);

    const sSlot = streakSlot('link');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('link'), null));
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
    stopTimer();
    recordDailyWin();
    const newRecord = bestMs <= 0 || elapsedMs < bestMs;
    if (newRecord) {
      bestMs = Math.round(elapsedMs);
      store.save(bestSlot, bestMs);
    }
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
      setText(modalEyebrow, 'LINK UP');
      setText(modalTitle, dailyResult ? '每日挑战完成！' : '全部消除！');
      setText(modalText, `${SIZE_LABEL[cfg.size]} · 重排 ${state.shuffles} 次${newRecord ? ' · 新纪录！' : ''}`);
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
      setText(modalTime, fmtTime(elapsedMs));
      setText(modalBest, fmtTime(bestMs));
      render();
      dialog.open();
    }, 280);
  }

  function handleTimeout(): void {
    if (state.status !== 'playing') return;
    stopTimer();
    const res = kernelLink.dispatch(state, { type: 'timeout' });
    if (!res.events.some((e) => e.type === 'timeout')) return;
    state = res.state;
    hintPair = null;
    sfx.play('fail');
    hapticCue('fail');
    render();
    setText(modalEyebrow, 'TIME UP');
    setText(modalTitle, '时间到！');
    setText(modalText, `还剩 ${state.pairsLeft} 对没消完，再试一次？`);
    setText(modalTime, fmtTime(elapsedMs));
    setText(modalBest, bestMs > 0 ? fmtTime(bestMs) : '--:--');
    modalDaily.hidden = true;
    modalDays.hidden = true;
    dialog.open();
  }

  // ---------- actions ----------

  function onTileClick(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    startTimer();
    if (hintPair) clearHint();
    const res = kernelLink.dispatch(state, { type: 'select', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    let matched: [number, number] | null = null;
    let mismatched: number | null = null;
    let won = false;
    for (const ev of res.events) {
      if (ev.type === 'select') {
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'deselect') {
        sfx.play('click');
      } else if (ev.type === 'mismatch') {
        sfx.play('mismatch');
        hapticCue('warning');
        mismatched = ev.b;
      } else if (ev.type === 'match') {
        matched = [ev.a, ev.b];
        sfx.play('match');
        hapticCue(matched ? 'hit' : 'tap');
      } else if (ev.type === 'shuffle') {
        chrome.toast('没有可连的牌了，已自动重排', 1400);
      } else if (ev.type === 'win') {
        won = true;
      }
    }
    render();
    if (matched) {
      pulseClass(cells[matched[0]] as HTMLButtonElement, 'is-pop');
      pulseClass(cells[matched[1]] as HTMLButtonElement, 'is-pop');
    }
    if (mismatched !== null) pulseClass(cells[mismatched] as HTMLButtonElement, 'is-shake');
    if (won) onWin();
  }

  function handleHint(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    sfx.play('click');
    const res = kernelLink.dispatch(state, { type: 'hint' });
    const ev = res.events.find((e) => e.type === 'hint');
    if (!ev || ev.type !== 'hint') {
      chrome.toast('暂时没有可连的牌', 1200);
      return;
    }
    if (hintTimer !== undefined) window.clearTimeout(hintTimer);
    hintPair = [ev.a, ev.b];
    sfx.play('flip');
    render();
    hintTimer = window.setTimeout(() => {
      hintPair = null;
      hintTimer = undefined;
      render();
    }, 1500);
  }

  function handleShuffle(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const before = state.shuffles;
    const res = kernelLink.dispatch(state, { type: 'shuffle' });
    if (res.state.shuffles === before) return;
    state = res.state;
    hintPair = null;
    sfx.play('flip');
    hapticCue('tap');
    render();
    chrome.toast('已重新排列剩余图案', 1200);
  }

  // ---------- bindings ----------

  hintBtn.addEventListener('click', handleHint);
  shuffleBtn.addEventListener('click', handleShuffle);
  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  newGame();
  render();
}