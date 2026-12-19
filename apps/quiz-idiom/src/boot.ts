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
  IDIOM_BANK_LABEL,
  kernelIdiom,
  normalizeConfigIdiom,
  type ConfigIdiom,
  type StateIdiom,
} from '@games/kernel-idiom';

export type GameIdiomOptions = ConfigIdiom;

export interface BootIdiomConfig {
  brand: BrandConfig;
  game?: GameIdiomOptions;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export function bootIdiom({ brand, game }: BootIdiomConfig): void {
  const cfg = normalizeConfigIdiom(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `idiom:best:${cfg.bank}:${cfg.count}`;
  let bestCorrect = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestCorrect) || bestCorrect < 0) bestCorrect = 0;

  const progressEl = $('#progress');
  const correctEl = $('#correct');
  const streakEl = $('#streak');
  const meaningEl = $('#meaning');
  const hintEl = $('#hint');
  const optionsEl = $('#options');
  const feedbackEl = $('#feedback');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalCorrect = $('#modal-correct');
  const modalStreak = $('#modal-streak');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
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
    },
  });

  let state: StateIdiom = kernelIdiom.createInitialState(newSeed(), cfg);

  // ---------- modal ----------

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- rendering ----------

  function render(): void {
    const q = state.questions[state.index];
    if (!q) return;
    const answered = state.picked !== -1;
    setText(progressEl, `${state.index + 1} / ${state.count}`);
    setText(correctEl, String(state.correct));
    setText(streakEl, String(state.streak));
    setText(meaningEl, q.meaning);

    if (state.hintEnabled) {
      hintEl.hidden = false;
      setText(hintEl, `提示：${q.hint}`);
    } else {
      hintEl.hidden = true;
      setText(hintEl, '');
    }

    optionsEl.innerHTML = q.options
      .map((opt, i) => {
        let cls = 'qz-opt';
        if (answered) {
          if (i === q.answer) cls += ' is-correct';
          else if (i === state.picked) cls += ' is-wrong';
          else cls += ' is-dim';
        }
        return `<button type="button" class="${cls}" data-i="${i}" ${answered ? 'disabled' : ''}>
          <span class="qz-opt__k">${LETTERS[i] ?? i + 1}</span>
          <span class="qz-opt__t">${opt}</span>
        </button>`;
      })
      .join('');

    if (!answered) {
      setText(feedbackEl, '');
      feedbackEl.dataset.tone = '';
    } else {
      const isCorrect = state.picked === q.answer;
      setText(feedbackEl, isCorrect ? `答对了！「${q.idiom}」` : `答错了，正确答案是「${q.idiom}」`);
      feedbackEl.dataset.tone = isCorrect ? 'good' : 'bad';
    }

    nextBtn.disabled = !answered;
    const last = state.index + 1 >= state.count;
    nextBtn.textContent = !answered ? '选择答案后继续' : last ? '查看成绩' : '下一题';
  }

  // ---------- game flow ----------

  function newGame(): void {
    closeModal();
    state = kernelIdiom.createInitialState(newSeed(), cfg);
    render();
    chrome.toast(
      `${IDIOM_BANK_LABEL[state.bank]}题库 · ${state.count} 题${state.hintEnabled ? ' · 已开首字提示' : ''}`,
      1600,
    );
  }

  function answer(option: number): void {
    if (state.status !== 'playing' || state.picked !== -1) return;
    sfx.unlock();
    const res = kernelIdiom.dispatch(state, { type: 'answer', option });
    const ev = res.events[0];
    if (ev?.type !== 'answer') return;
    state = res.state;
    if (ev.correct) {
      sfx.play('match');
      hapticCue('hit');
    } else {
      sfx.play('fail');
      hapticCue('warning');
    }
    render();
    if (ev.correct) pulseClass(correctEl, 'is-bumped');
  }

  function next(): void {
    if (state.picked === -1) return;
    sfx.unlock();
    const res = kernelIdiom.dispatch(state, { type: 'next' });
    const ev = res.events[0];
    if (!ev) return;
    if (ev.type === 'finish') {
      state = res.state;
      handleFinish(ev.correct, ev.total, ev.bestStreak);
      return;
    }
    if (ev.type === 'next') {
      state = res.state;
      sfx.play('flip');
      render();
    }
  }

  function handleFinish(correct: number, total: number, bestStreak: number): void {
    const newRecord = correct > bestCorrect;
    if (newRecord) {
      bestCorrect = correct;
      store.save(bestSlot, bestCorrect);
    }
    const ratio = total > 0 ? correct / total : 0;
    if (ratio >= 0.8) {
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
    } else {
      sfx.play('finish');
      if (newRecord) sfx.play('record', { delay: 0.16 });
      hapticCue('tap');
    }
    setText(modalTitle, newRecord ? '新纪录！' : ratio >= 0.8 ? '答得不错！' : '答完啦！');
    setText(
      modalText,
      newRecord
        ? `这局答对 ${correct} 题，刷新了最佳成绩。`
        : ratio >= 0.8
          ? '成语功底在线，换一局再来。'
          : '看释义抓关键词，下一局会更顺。',
    );
    setText(modalCorrect, `${correct} / ${total}`);
    setText(modalStreak, String(bestStreak));
    setText(modalBest, `${bestCorrect} / ${total}`);
    openModal();
  }

  // ---------- input ----------

  optionsEl.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.qz-opt') : null;
    if (!btn || btn.disabled) return;
    answer(Number(btn.dataset.i));
  });
  nextBtn.addEventListener('click', next);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (modal.classList.contains('is-open')) return;
    const key = e.key.toUpperCase();
    const idx = LETTERS.indexOf(key);
    if (idx >= 0) answer(idx);
    else if (/^[1-4]$/.test(key)) answer(Number(key) - 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      next();
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  const hintFooter = $('.hint');
  setText(hintFooter, `看释义选出对应的成语 · 答对连击 · 共 ${state.count} 题`);
  render();
  chrome.toast(
    `${IDIOM_BANK_LABEL[state.bank]}题库 · ${state.count} 题${state.hintEnabled ? ' · 已开首字提示' : ''}`,
    1600,
  );
}