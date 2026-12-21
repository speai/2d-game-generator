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
import { accuracy, typingChars } from '@games/drill';
import {
  createStateQuizTyping,
  dispatchQuizTyping,
  normalizeConfigQuizTyping,
  TYPING_LANG_LABEL,
  TYPING_MODE_LABEL,
  typingOverallAccuracy,
  type ConfigQuizTyping,
  type ResultQuizTyping,
  type StateQuizTyping,
  type TypingLang,
  type TypingMode,
} from '@games/kernel-quiz-typing';

export interface GameQuizTypingOptions {
  lang?: TypingLang;
  mode?: TypingMode;
}

export interface BootQuizTypingConfig {
  brand: BrandConfig;
  game?: GameQuizTypingOptions;
}

const STATUS_DEFAULT = '照着上方文字输入，标点与大小写需一致';

export function bootQuizTyping({ brand, game }: BootQuizTypingConfig): void {
  const cfg: ConfigQuizTyping = normalizeConfigQuizTyping(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `typing:best:${cfg.mode}:${cfg.lang}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const scoreEl = $('#score');
  const accuracyEl = $('#accuracy');
  const progressEl = $('#progress');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const roundTagEl = $('#round-tag');
  const modeTagEl = $('#mode-tag');
  const promptEl = $('#prompt');
  const inputEl = $<HTMLInputElement>('#type-input');
  const feedbackEl = $('#feedback');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const skipBtn = $<HTMLButtonElement>('#btn-skip');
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

  let state: StateQuizTyping = createStateQuizTyping(newSeed(), cfg);
  let roundEnded = false;
  let composing = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function keystrokeAccuracy(): number {
    if (state.keystrokes <= 0) return state.status === 'done' ? 0 : 1;
    return accuracy(Math.max(0, state.keystrokes - state.mistakes), state.keystrokes);
  }

  function statusOf(): string {
    if (state.status === 'done') return `练习完成！得分 ${state.score}`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'skip') return '已跳过本句，继续下一句';
    if (state.lastEvent === 'line') {
      return `太棒了！本句 +${state.lastPoints} 分 · 准确率 ${Math.round(state.lastAccuracy * 100)}%`;
    }
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.status === 'done') return `完成 ${state.total - state.skipped}/${state.total} 句 · 得分 ${state.score}`;
    if (state.lastEvent === 'line') {
      return `✓ 本句 +${state.lastPoints} 分 · 准确率 ${Math.round(state.lastAccuracy * 100)}%`;
    }
    if (state.lastEvent === 'skip') return `已跳过：${state.lastLine}（${state.lastLineChars} 字符未计分）`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return '逐字对照上方文字，输入正确会自动变绿';
  }

  function renderPrompt(): void {
    promptEl.innerHTML = '';
    const chars = typingChars(state.prompt);
    chars.forEach((ch, i) => {
      const span = document.createElement('span');
      span.className = 'qt-ch';
      const st = state.states[i];
      if (st === 'correct') span.classList.add('is-correct');
      else if (st === 'wrong') span.classList.add('is-wrong');
      const isSpace = ch === ' ';
      if (isSpace) span.classList.add('qt-ch--space');
      span.textContent = isSpace ? '\u00a0' : ch;
      promptEl.appendChild(span);
    });
    promptEl.setAttribute('aria-label', `目标文字：${state.prompt}`);
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(accuracyEl, `${Math.round(keystrokeAccuracy() * 100)}%`);
    setText(progressEl, `${Math.min(state.round + 1, state.total)}/${state.total}`);
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(roundTagEl, state.status === 'done' ? '全部完成' : `第 ${state.round + 1}/${state.total} 句`);
    setText(modeTagEl, `${TYPING_LANG_LABEL[state.lang]} · ${TYPING_MODE_LABEL[state.mode]}`);
    renderPrompt();
    if (inputEl.value !== state.input) inputEl.value = state.input;
    inputEl.disabled = state.status !== 'playing';
    inputEl.maxLength = typingChars(state.prompt).length;
    skipBtn.disabled = state.status !== 'playing';
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'line');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'skip');

    stageEl.dataset.status = state.status;
    stageEl.dataset.lang = state.lang;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.round = String(state.round);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.prompt = state.prompt;
    stageEl.dataset.input = state.input;
    stageEl.dataset.targetChars = String(typingChars(state.prompt).length);
    stageEl.dataset.typedChars = String(state.typedChars);
    stageEl.dataset.correctChars = String(state.correctChars);
    stageEl.dataset.progressRatio = state.progress.toFixed(4);
    stageEl.dataset.keystrokes = String(state.keystrokes);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.lineKeys = String(state.lineKeys);
    stageEl.dataset.lineMistakes = String(state.lineMistakes);
    stageEl.dataset.totalCorrectChars = String(state.totalCorrectChars);
    stageEl.dataset.totalTargetChars = String(state.totalTargetChars);
    stageEl.dataset.skipped = String(state.skipped);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.overallAccuracy = typingOverallAccuracy(state).toFixed(4);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastAccuracy = state.lastAccuracy.toFixed(4);
    stageEl.dataset.lastLine = state.lastLine;
    stageEl.dataset.lastSkipped = state.lastSkipped ? '1' : '0';
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const isRecord = state.score > best;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    const doneLines = state.total - state.skipped;
    const acc = Math.round(keystrokeAccuracy() * 100);
    setText(modalEyebrow, 'TYPING COMPLETE');
    setText(modalTitle, '练习完成！');
    setText(
      modalText,
      `${TYPING_LANG_LABEL[state.lang]} · ${TYPING_MODE_LABEL[state.mode]} · 完成 ${doneLines}/${state.total} 句 · 正确 ${state.totalCorrectChars}/${state.totalTargetChars} 字符 · 准确率 ${acc}% · 跳过 ${state.skipped} 句${isRecord ? ' · 新纪录！' : ''}`,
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

  function apply(res: ResultQuizTyping): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('line')) {
      sfx.play('success');
      hapticCue('success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (ev.includes('skip')) {
      sfx.play('click');
      hapticCue('tap');
    }
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function handleInput(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizTyping(state, { type: 'input', value: inputEl.value });
    if (!res.events.length) {
      inputEl.value = state.input;
      return;
    }
    apply(res);
    if (state.status === 'playing') {
      try {
        inputEl.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
    }
  }

  function newGame(): void {
    roundEnded = false;
    composing = false;
    dialog.close();
    state = createStateQuizTyping(newSeed(), cfg);
    render();
    chrome.toast(`${TYPING_LANG_LABEL[state.lang]} · ${TYPING_MODE_LABEL[state.mode]} · ${state.total} 句`, 1500);
  }

  function resetRound(): void {
    roundEnded = false;
    composing = false;
    dialog.close();
    state = dispatchQuizTyping(state, { type: 'reset' }).state;
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  inputEl.addEventListener('compositionstart', () => {
    composing = true;
  });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
    handleInput();
  });
  inputEl.addEventListener('input', () => {
    if (!composing) handleInput();
  });
  skipBtn.addEventListener('click', () => {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizTyping(state, { type: 'skip' });
    if (res.events.length) apply(res);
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
    const t = e.target;
    const inInput = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
    if (inInput) {
      if (e.key === 'Escape') {
        inputEl.blur();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      inputEl.focus({ preventScroll: true });
    }
  });

  newGame();
}