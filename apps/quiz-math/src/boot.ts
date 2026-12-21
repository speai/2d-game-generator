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
  createStateQuizMath,
  dispatchQuizMath,
  normalizeConfigQuizMath,
  QUIZ_MATH_DIFFICULTY_LABEL,
  type ConfigQuizMath,
  type QuizMathDifficulty,
  type QuizMathTime,
  type ResultQuizMath,
  type StateQuizMath,
} from '@games/kernel-quiz-math';

export interface GameQuizMathOptions {
  difficulty?: QuizMathDifficulty;
  time?: QuizMathTime;
}

export interface BootQuizMathConfig {
  brand: BrandConfig;
  game?: GameQuizMathOptions;
}

const STATUS_DEFAULT = '点数字键输入答案，再按“确定”提交';
const TICK_MS = 250;

export function bootQuizMath({ brand, game }: BootQuizMathConfig): void {
  const cfg: ConfigQuizMath = normalizeConfigQuizMath(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `quiz-math:best:${cfg.difficulty}:${cfg.time}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const progressEl = $('#progress');
  const tagEl = $('#difficulty-tag');
  const questionEl = $('#question');
  const answerEl = $('#answer');
  const feedbackEl = $('#feedback');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const keypadEl = $('#keypad');
  const keyButtons = [...keypadEl.querySelectorAll<HTMLButtonElement>('.qm-key')];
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

  let state: StateQuizMath = createStateQuizMath(newSeed(), cfg);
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
      if (state.endedReason === 'time') return `时间到！本局答对 ${state.correct} 题`;
      return `本局完成！答对 ${state.correct}/${state.total} 题 · 得分 ${state.score}`;
    }
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
      return `回答正确！+${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return `回答错误，正确答案是 ${state.lastAnswer}`;
    if (state.lastEvent === 'timeout') return `时间到！本局答对 ${state.correct} 题`;
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ×${comboMultiplier(state.streak, { step: 0.1, cap: 3 })}` : '';
      return `✓ ${state.lastInput} · +${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return `✗ ${state.lastInput} · 正确答案 ${state.lastAnswer}`;
    if (state.lastEvent === 'timeout') return `时间到 · 答对 ${state.correct} 题`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return '把答案填进下方数字键';
  }

  function renderClock(): void {
    setText(timeEl, String(timeLeftSeconds()));
    timeEl.classList.toggle('is-low', state.status === 'playing' && state.remainingMs <= 10_000);
    stageEl.dataset.remainingMs = String(state.remainingMs);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    renderClock();
    setText(statusEl, statusOf());
    setText(progressEl, `第 ${Math.min(state.index + 1, state.total)}/${state.total} 题`);
    setText(tagEl, `${QUIZ_MATH_DIFFICULTY_LABEL[state.difficulty]} · ${state.time} 秒`);
    setText(questionEl, state.question.text);
    setText(answerEl, state.typed || '—');
    answerEl.classList.toggle('is-filled', state.typed.length > 0);
    answerEl.classList.toggle('is-wrong', state.lastEvent === 'wrong' && state.typed.length === 0);
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'correct');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'wrong');
    for (const btn of keyButtons) {
      btn.disabled = state.status !== 'playing';
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.time = String(state.time);
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.typed = state.typed;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastInput = state.lastInput;
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastAnswer = state.lastAnswer === null ? '' : String(state.lastAnswer);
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
      const res = dispatchQuizMath(state, { type: 'tick', ms: TICK_MS });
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
    setText(modalEyebrow, timedOut ? 'TIME UP' : 'DRILL COMPLETE');
    setText(modalTitle, timedOut ? '时间到！' : '速算完成！');
    setText(
      modalText,
      `${QUIZ_MATH_DIFFICULTY_LABEL[state.difficulty]} · ${state.time} 秒 · 答对 ${state.correct}/${state.total} 题 · 最高连击 ×${state.bestStreak} · 用时 ${elapsedDisplaySeconds()} 秒${isRecord ? ' · 新纪录！' : ''}`,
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

  function apply(res: ResultQuizMath): void {
    state = res.state;
    if (res.events.includes('correct')) {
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

  function pressKey(key: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (/^[0-9]$/.test(key)) {
      const res = dispatchQuizMath(state, { type: 'digit', digit: key });
      if (res.events.length) {
        sfx.play('digit');
        apply(res);
      }
      return;
    }
    if (key === 'back') {
      const res = dispatchQuizMath(state, { type: 'back' });
      if (res.events.length) {
        sfx.play('tap');
        apply(res);
      }
      return;
    }
    if (key === 'submit') {
      if (!state.typed) {
        sfx.play('warn');
        pulseClass(answerEl, 'is-shake');
        chrome.toast('先输入答案再提交', 1100);
        return;
      }
      apply(dispatchQuizMath(state, { type: 'submit' }));
    }
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateQuizMath(newSeed(), cfg);
    render();
    startTimer();
    chrome.toast(`${QUIZ_MATH_DIFFICULTY_LABEL[state.difficulty]}难度 · ${state.time} 秒 · 10 题`, 1500);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = dispatchQuizMath(state, { type: 'reset' }).state;
    render();
    startTimer();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  keypadEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.qm-key');
    if (!btn || btn.disabled) return;
    pressKey(btn.dataset.key ?? '');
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
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      pressKey(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      pressKey('back');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pressKey('submit');
    }
  });

  newGame();
}