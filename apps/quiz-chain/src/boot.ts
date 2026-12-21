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
import { comboMultiplier } from '@games/drill';
import {
  CHAIN_DECKS,
  CHAIN_DECK_LABEL,
  answerChainIdiom,
  createStateQuizChain,
  currentChainIdiom,
  dispatchQuizChain,
  normalizeConfigQuizChain,
  type ActionQuizChain,
  type ChainDeck,
  type ChainTime,
  type ConfigQuizChain,
  type ResultQuizChain,
  type StateQuizChain,
} from '@games/kernel-quiz-chain';

export interface GameQuizChainOptions {
  deck?: ChainDeck;
  time?: ChainTime;
}

export interface BootQuizChainConfig {
  brand: BrandConfig;
  game?: GameQuizChainOptions;
}

const STATUS_DEFAULT = '选出能接上末字的成语';
const TICK_MS = 250;

export function bootQuizChain({ brand, game }: BootQuizChainConfig): void {
  const cfg: ConfigQuizChain = normalizeConfigQuizChain(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `quiz-chain:best:${cfg.deck}:${cfg.time}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const timeEl = $('#time');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const stepCountEl = $('#step-count');
  const deckTagEl = $('#deck-tag');
  const chainEl = $('#chain');
  const currentEl = $('#current-idiom');
  const lastCharEl = $('#last-char');
  const choicesEl = $('#choices');
  const feedbackEl = $('#feedback');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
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

  let state: StateQuizChain = createStateQuizChain(newSeed(), cfg);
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
      if (state.endedReason === 'time') return `时间到！本局接对 ${state.correct} 步`;
      return `接龙完成！接对 ${state.correct}/${state.total} 步 · 得分 ${state.score}`;
    }
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
      return `接对了！+${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return '这个成语接不上，再想想';
    if (state.lastEvent === 'timeout') return `时间到！本局接对 ${state.correct} 步`;
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ×${comboMultiplier(state.streak, { step: 0.1, cap: 2 })}` : '';
      return `✓ ${state.lastPicked} · +${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return `✗「${state.lastPicked}」接不上 · 再选一个`;
    if (state.lastEvent === 'timeout') return `时间到 · 接对 ${state.correct} 步`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return '读一读当前成语的最后一个字，再接下一句';
  }

  function renderClock(): void {
    setText(timeEl, String(timeLeftSeconds()));
    timeEl.classList.toggle('is-low', state.status === 'playing' && state.remainingMs <= 10_000);
    stageEl.dataset.remainingMs = String(state.remainingMs);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
  }

  function renderChain(): void {
    const idioms = CHAIN_DECKS[state.deck].idioms;
    const built = idioms.slice(0, Math.min(state.round, state.total));
    const current = currentChainIdiom(state);
    chainEl.innerHTML = '';
    const parts = [...built.map((word) => ({ word, current: false }))];
    if (current) parts.push({ word: current, current: true });
    if (!parts.length) {
      chainEl.hidden = true;
      return;
    }
    chainEl.hidden = false;
    parts.forEach((part, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'qch-chain__sep';
        sep.textContent = '→';
        sep.setAttribute('aria-hidden', 'true');
        chainEl.appendChild(sep);
      }
      const chip = document.createElement('span');
      chip.className = part.current ? 'qch-chain__word is-current' : 'qch-chain__word';
      chip.textContent = part.word;
      chainEl.appendChild(chip);
    });
    chainEl.scrollLeft = chainEl.scrollWidth;
  }

  function renderChoices(): void {
    choicesEl.innerHTML = '';
    state.choices.forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qch-opt';
      btn.dataset.index = String(i);
      btn.dataset.word = choice;
      btn.textContent = choice;
      btn.setAttribute('aria-label', `选项 ${i + 1}：${choice}`);
      if (state.wrongChoices.includes(i)) {
        btn.classList.add('is-wrong');
        btn.disabled = true;
      }
      if (state.status !== 'playing') btn.disabled = true;
      choicesEl.appendChild(btn);
    });
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    renderClock();
    setText(statusEl, statusOf());
    setText(stepCountEl, `第 ${Math.min(state.round + 1, state.total)}/${state.total} 步`);
    setText(deckTagEl, `${CHAIN_DECK_LABEL[state.deck]} · ${state.time} 秒`);
    const current = currentChainIdiom(state);
    setText(currentEl, current || '本轮已完成');
    const lastChar = Array.from(current).slice(-1)[0] ?? '';
    setText(lastCharEl, lastChar || '—');
    renderChain();
    renderChoices();
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'correct');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'wrong');

    stageEl.dataset.status = state.status;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.time = String(state.time);
    stageEl.dataset.round = String(state.round);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.currentIdiom = current;
    stageEl.dataset.answerIdiom = answerChainIdiom(state);
    stageEl.dataset.choices = state.choices.join('|');
    stageEl.dataset.wrongChoices = state.wrongChoices.join(',');
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastAnswer = state.lastAnswer;
    stageEl.dataset.lastPoints = String(state.lastPoints);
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
      const res = dispatchQuizChain(state, { type: 'tick', ms: TICK_MS });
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
    setText(modalEyebrow, timedOut ? 'TIME UP' : 'CHAIN COMPLETE');
    setText(modalTitle, timedOut ? '时间到！' : '接龙完成！');
    setText(
      modalText,
      `${CHAIN_DECK_LABEL[state.deck]} · ${state.time} 秒 · 接对 ${state.correct}/${state.total} 步 · 最高连击 ×${state.bestStreak} · 用时 ${elapsedDisplaySeconds()} 秒${isRecord ? ' · 新纪录！' : ''}`,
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

  function apply(res: ResultQuizChain): void {
    state = res.state;
    if (res.events.includes('correct')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (res.events.includes('wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(currentEl, 'is-shake');
    } else if (res.events.includes('timeout')) {
      sfx.play('over');
      hapticCue('warning');
    }
    render();
    if (res.events.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionQuizChain): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizChain(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateQuizChain(newSeed(), cfg);
    render();
    startTimer();
    chrome.toast(`${CHAIN_DECK_LABEL[state.deck]} · ${state.time} 秒 · 8 步接龙`, 1500);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = dispatchQuizChain(state, { type: 'reset' }).state;
    render();
    startTimer();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  choicesEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.qch-opt');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', index: Number(btn.dataset.index) });
  });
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
    if (dialog.isOpen) return;
    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      if (idx < state.choices.length && !state.wrongChoices.includes(idx)) {
        e.preventDefault();
        act({ type: 'pick', index: idx });
      }
    }
  });

  newGame();
}