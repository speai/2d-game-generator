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
  createStateMake24,
  dispatchMake24,
  MAKE24_DIFFICULTY_LABEL,
  normalizeConfigMake24,
  type ActionMake24,
  type ConfigMake24,
  type Make24Difficulty,
  type Make24Op,
  type Make24Reason,
  type Make24Time,
  type ResultMake24,
  type StateMake24,
} from '@games/kernel-cards-24';

export interface GameCards24Options {
  difficulty?: Make24Difficulty;
  time?: Make24Time;
}

export interface BootCards24Config {
  brand: BrandConfig;
  game?: GameCards24Options;
}

const STATUS_DEFAULT = '用四张数字卡和运算符，组成等于 24 的算式';
const TICK_MS = 250;
const REASON_TEXT: Record<Make24Reason, string> = {
  '': '',
  incomplete: '每张数字卡都要恰好用一次',
  not24: '算式结果不是 24，再调整一下',
  syntax: '算式还不完整，检查括号或运算符',
  div_zero: '不能除以 0',
  bad_char: '算式里有无法识别的符号',
  empty: '先组合一个算式',
  hint: '提示',
  timeout: '时间到',
};

export function bootCards24({ brand, game }: BootCards24Config): void {
  const cfg: ConfigMake24 = normalizeConfigMake24(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `cards-24:best:${cfg.difficulty}:${cfg.time}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const scoreEl = $('#score');
  const timeEl = $('#time');
  const solvedEl = $('#solved');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const progressEl = $('#progress');
  const tagEl = $('#difficulty-tag');
  const numbersEl = $('#numbers');
  const exprEl = $('#expr');
  const feedbackEl = $('#feedback');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const backBtn = $<HTMLButtonElement>('#btn-back');
  const clearBtn = $<HTMLButtonElement>('#btn-clear');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const submitBtn = $<HTMLButtonElement>('#btn-submit');
  const opButtons = [...document.querySelectorAll<HTMLButtonElement>('.m24-op')];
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

  let state: StateMake24 = createStateMake24(newSeed(), cfg);
  let roundEnded = false;
  let timer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function timeLeftSeconds(): number {
    return Math.ceil(state.remainingMs / 1000);
  }

  function elapsedDisplaySeconds(): number {
    return Math.max(1, Math.ceil(state.elapsedMs / 1000));
  }

  function statusOf(): string {
    if (state.status === 'done') {
      if (state.endedReason === 'time') return `时间到！本局解出 ${state.solved}/${state.total} 题`;
      return `全部解出！得分 ${state.score}`;
    }
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'solved') return `太棒了！${state.lastExpr} = 24 · +${state.lastPoints} 分`;
    if (state.lastEvent === 'hint') return `提示给出答案：${state.lastExpr} = 24 · +${state.lastPoints} 分`;
    if (state.lastEvent === 'wrong') return REASON_TEXT[state.lastReason] || REASON_TEXT.not24;
    if (state.lastEvent === 'timeout') return `时间到！本局解出 ${state.solved}/${state.total} 题`;
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.lastEvent === 'solved') return `✓ ${state.lastExpr} = 24 · 完成 +${state.lastPoints} 分`;
    if (state.lastEvent === 'hint') return `✓ ${state.lastExpr} = 24 · 提示 +${state.lastPoints} 分`;
    if (state.lastEvent === 'wrong') return `✗ ${state.lastExpr || '（空）'} · ${REASON_TEXT[state.lastReason]}`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'timeout') return `时间到 · 解出 ${state.solved}/${state.total} 题`;
    return '用每张数字卡一次，结果等于 24';
  }

  function renderNumbers(): void {
    numbersEl.innerHTML = '';
    state.nums.forEach((num, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm24-num';
      btn.dataset.index = String(i);
      btn.dataset.value = String(num);
      btn.textContent = String(num);
      const used = state.used[i] === true;
      btn.disabled = used || state.status !== 'playing';
      btn.classList.toggle('is-used', used);
      btn.setAttribute('aria-label', `数字 ${num}${used ? '，已使用' : ''}`);
      numbersEl.appendChild(btn);
    });
  }

  function renderClock(): void {
    setText(timeEl, String(timeLeftSeconds()));
    timeEl.classList.toggle('is-low', state.status === 'playing' && state.remainingMs <= 15_000);
    stageEl.dataset.remainingMs = String(state.remainingMs);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(solvedEl, `${state.solved}/${state.total}`);
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(progressEl, `第 ${Math.min(state.index + 1, state.total)}/${state.total} 题`);
    setText(tagEl, `${MAKE24_DIFFICULTY_LABEL[state.difficulty]} · ${state.time} 秒`);
    renderNumbers();
    exprEl.textContent = state.expr || '点数字卡片开始组合';
    exprEl.classList.toggle('is-empty', state.expr.length === 0);
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'solved' || state.lastEvent === 'hint');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'wrong');
    const done = state.status !== 'playing';
    const empty = state.tokens.length === 0;
    backBtn.disabled = done || empty;
    clearBtn.disabled = done || empty;
    hintBtn.disabled = done;
    submitBtn.disabled = done || empty;
    for (const btn of opButtons) btn.disabled = done;
    renderClock();

    stageEl.dataset.status = state.status;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.time = String(state.time);
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.nums = state.nums.join(',');
    stageEl.dataset.used = state.used.map((u) => (u ? '1' : '0')).join('');
    stageEl.dataset.tokens = String(state.tokens.length);
    stageEl.dataset.expr = state.expr;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.solved = String(state.solved);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.roundMisses = String(state.roundMisses);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastExpr = state.lastExpr;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastVia = state.lastVia;
    stageEl.dataset.lastReason = state.lastReason;
    stageEl.dataset.lastAnswer = state.lastAnswer;
    stageEl.dataset.lastSolved = state.lastSolved === null ? '' : state.lastSolved ? '1' : '0';
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function stopTimer(): void {
    if (timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }

  function startTimer(): void {
    stopTimer();
    timer = window.setInterval(() => {
      if (state.status !== 'playing' || dialog.isOpen) return;
      const res = dispatchMake24(state, { type: 'tick', ms: TICK_MS });
      if (res.events.length) apply(res);
      else {
        state = res.state;
        renderClock();
      }
    }, TICK_MS);
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    stopTimer();
    const isRecord = state.score > best;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    const timedOut = state.endedReason === 'time';
    setText(modalEyebrow, timedOut ? 'TIME UP' : 'ALL SOLVED');
    setText(modalTitle, timedOut ? '时间到！' : '五题全解！');
    setText(
      modalText,
      `${MAKE24_DIFFICULTY_LABEL[state.difficulty]} · ${state.time} 秒 · 解出 ${state.solved}/${state.total} 题 · 提示 ${state.hints} 次 · 失误 ${state.misses} 次 · 用时 ${elapsedDisplaySeconds()} 秒${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function apply(res: ResultMake24): void {
    state = res.state;
    if (res.events.includes('hint')) {
      sfx.play('reveal');
      hapticCue('select');
    } else if (res.events.includes('solved')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (res.events.includes('wrong')) {
      sfx.play('fail');
      hapticCue('fail');
    } else if (res.events.includes('timeout')) {
      sfx.play('over');
      hapticCue('warning');
    }
    render();
    if (res.events.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionMake24): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchMake24(state, action);
    if (!res.events.length) {
      if (action.type === 'submit') {
        sfx.play('warn');
        pulseClass(exprEl, 'is-shake');
        chrome.toast('先点数字卡片组合算式', 1100);
      }
      return;
    }
    if (action.type === 'num' || action.type === 'op' || action.type === 'paren') sfx.play('tap');
    else if (action.type === 'back' || action.type === 'clear') sfx.play('click');
    apply(res);
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateMake24(newSeed(), cfg);
    render();
    startTimer();
    chrome.toast(`${MAKE24_DIFFICULTY_LABEL[state.difficulty]}难度 · ${state.time} 秒 · 5 题`, 1500);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = dispatchMake24(state, { type: 'reset' }).state;
    render();
    startTimer();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  numbersEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.m24-num');
    if (!btn || btn.disabled) return;
    act({ type: 'num', index: Number(btn.dataset.index) });
  });
  for (const btn of opButtons) {
    btn.addEventListener('click', () => {
      if (btn.dataset.op) act({ type: 'op', op: btn.dataset.op as Make24Op });
      else if (btn.dataset.paren === '(' || btn.dataset.paren === ')') act({ type: 'paren', p: btn.dataset.paren });
    });
  }
  backBtn.addEventListener('click', () => act({ type: 'back' }));
  clearBtn.addEventListener('click', () => act({ type: 'clear' }));
  hintBtn.addEventListener('click', () => act({ type: 'hint' }));
  submitBtn.addEventListener('click', () => act({ type: 'submit' }));
  resetBtn.addEventListener('click', () => {
    if (dialog.isOpen) return;
    sfx.unlock();
    resetRound();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (e.key === 'h' || e.key === 'H') {
      if (!e.repeat) hintBtn.click();
      return;
    }
    if (dialog.isOpen) return;
    if (e.key >= '1' && e.key <= '4') {
      e.preventDefault();
      act({ type: 'num', index: Number(e.key) - 1 });
    } else if (e.key === '+') {
      e.preventDefault();
      act({ type: 'op', op: '+' });
    } else if (e.key === '-') {
      e.preventDefault();
      act({ type: 'op', op: '-' });
    } else if (e.key === '*' || e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      act({ type: 'op', op: '×' });
    } else if (e.key === '/') {
      e.preventDefault();
      act({ type: 'op', op: '÷' });
    } else if (e.key === '(' || e.key === ')') {
      e.preventDefault();
      act({ type: 'paren', p: e.key });
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      act({ type: 'back' });
    } else if (e.key === 'Escape') {
      e.preventDefault();
      act({ type: 'clear' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      act({ type: 'submit' });
    }
  });

  newGame();
}