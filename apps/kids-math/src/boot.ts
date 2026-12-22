import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  newSeed,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  KIDS_MATH_AGE_HINT,
  KIDS_MATH_AGE_LABEL,
  KIDS_MATH_AGE_LONG,
  KIDS_MATH_KIND_LABEL,
  createStateKidsMath,
  currentKidsMathQuestion,
  dispatchKidsMath,
  normalizeConfigKidsMath,
  type ActionKidsMath,
  type KidsMathQuestion,
  type KidsMathShape,
  type ResultKidsMath,
  type StateKidsMath,
} from '@games/kernel-kids-math';

export interface GameKidsMathOptions {
  age?: string;
}

export interface BootKidsMathConfig {
  brand: BrandConfig;
  game?: GameKidsMathOptions;
}

const SHAPE_SVG: Record<KidsMathShape, string> = {
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" fill="#fbbf24" stroke="#b45309" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  apple:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c-2-2-6-1.6-7 1.8-1 3.6 1.4 9.2 4.2 10.4 1 .4 1.9.3 2.8-.2.9.5 1.8.6 2.8.2 2.8-1.2 5.2-6.8 4.2-10.4C18 5.4 14 5 12 7z" fill="#ef4444" stroke="#991b1b" stroke-width="1.6"/><path d="M12 7c0-2 1.4-3.4 3.4-3.8.2 2-1.2 3.6-3.4 3.8z" fill="#22c55e"/></svg>',
  heart:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.6-4.6-7.6-10A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.6 2.9c0 5.4-7.6 10-7.6 10z" fill="#f472b6" stroke="#be185d" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  dot: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="#38bdf8" stroke="#0369a1" stroke-width="1.6"/></svg>',
};

function itemsHtml(shape: KidsMathShape, count: number): string {
  return `<span class="kmt-item">${SHAPE_SVG[shape]}</span>`.repeat(Math.max(0, count));
}

export function bootKidsMath({ brand, game }: BootKidsMathConfig): void {
  const cfg = normalizeConfigKidsMath(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `kids-math:best:${cfg.age}`;
  const rawBest = store.load<unknown>(bestSlot, 0);
  let best = typeof rawBest === 'number' && Number.isFinite(rawBest) && rawBest > 0 ? Math.floor(rawBest) : 0;

  const stageEl = $('#stage');
  const scoreEl = $('#score');
  const correctEl = $('#correct');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const progressEl = $('#progress');
  const modeTagEl = $('#mode-tag');
  const kindTagEl = $('#kind-tag');
  const qIndexEl = $('#q-index');
  const visualEl = $('#visual');
  const promptEl = $('#prompt');
  const stemEl = $('#stem');
  const optionsEl = $('#options');
  const explainEl = $('#explain');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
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

  let state: StateKidsMath = createStateKidsMath({ age: cfg.age }, newSeed());
  let roundEnded = false;
  let visualKey = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  stageEl.dataset.age = cfg.age;
  modeTagEl.textContent = KIDS_MATH_AGE_LABEL[cfg.age];
  modeTagEl.setAttribute('title', KIDS_MATH_AGE_HINT[cfg.age]);

  function statusOf(): string {
    const q = currentKidsMathQuestion(state);
    if (state.status === 'done') return `全部答完啦！答对 ${state.correct}/${state.total} 题`;
    if (state.lastEvent === 'pick-correct') {
      return `答对啦！+${state.lastPoints} 分${state.streak >= 2 ? ` · 连对 ${state.streak}` : ''}`;
    }
    if (state.lastEvent === 'pick-wrong' && q) return `答错了，正确答案是「${q.options[q.answer]}」`;
    if (state.lastEvent === 'next') return `第 ${state.index + 1} 题来啦，加油！`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return KIDS_MATH_AGE_HINT[state.age];
  }

  function renderVisual(q: KidsMathQuestion | null): void {
    const key = q && q.visual ? `${q.id}:${q.visual.shape}:${q.visual.left}:${q.visual.right}` : '';
    if (key === visualKey) return;
    visualKey = key;
    if (!q || !q.visual) {
      visualEl.hidden = true;
      visualEl.innerHTML = '';
      visualEl.className = 'kmt-visual';
      return;
    }
    const v = q.visual;
    visualEl.hidden = false;
    if (v.right > 0) {
      visualEl.className = 'kmt-visual kmt-visual--compare';
      visualEl.innerHTML =
        `<div class="kmt-group kmt-group--half" data-side="left">${itemsHtml(v.shape, v.left)}</div>` +
        `<span class="kmt-vs" aria-hidden="true">VS</span>` +
        `<div class="kmt-group kmt-group--half" data-side="right">${itemsHtml(v.shape, v.right)}</div>`;
    } else {
      visualEl.className = 'kmt-visual kmt-visual--count';
      visualEl.innerHTML = `<div class="kmt-group" data-side="left">${itemsHtml(v.shape, v.left)}</div>`;
    }
  }

  function renderOptions(q: KidsMathQuestion | null): void {
    if (!q || state.status !== 'playing') {
      if (optionsEl.dataset.key !== '') {
        optionsEl.innerHTML = '';
        optionsEl.dataset.key = '';
      }
      return;
    }
    const key = `${q.id}:${q.options.join('|')}`;
    if (optionsEl.dataset.key !== key) {
      optionsEl.dataset.key = key;
      optionsEl.innerHTML = '';
      q.options.forEach((option, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kmt-opt';
        btn.dataset.index = String(i);
        btn.dataset.option = option;
        btn.setAttribute('aria-label', `选项 ${i + 1}：${option}`);
        const badge = document.createElement('span');
        badge.className = 'kmt-opt__key';
        badge.textContent = String(i + 1);
        badge.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.className = 'kmt-opt__text';
        text.textContent = option;
        btn.append(badge, text);
        optionsEl.appendChild(btn);
      });
    }
    optionsEl.classList.toggle('is-words', q.kind === 'compare');
    const btns = optionsEl.querySelectorAll<HTMLButtonElement>('.kmt-opt');
    btns.forEach((btn, i) => {
      const isAnswer = i === q.answer;
      const isPicked = i === state.picked;
      btn.disabled = state.answered;
      btn.classList.toggle('is-correct', state.answered && isAnswer);
      btn.classList.toggle('is-wrong', state.answered && isPicked && !isAnswer);
      btn.classList.toggle('is-picked', state.answered && isPicked);
      btn.classList.toggle('is-faded', state.answered && !isAnswer && !isPicked);
    });
  }

  function render(): void {
    const q = currentKidsMathQuestion(state);
    setText(scoreEl, String(state.score));
    setText(correctEl, `${state.correct}/${state.total}`);
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    const shownIndex = state.status === 'done' ? state.total : Math.min(state.total, state.index + 1);
    setText(progressEl, `${shownIndex}/${state.total}`);
    if (q) {
      setText(kindTagEl, KIDS_MATH_KIND_LABEL[q.kind]);
      setText(qIndexEl, `第 ${state.index + 1} / ${state.total} 题`);
      setText(promptEl, q.prompt);
      setText(stemEl, q.stem);
    } else {
      setText(kindTagEl, '完成');
      setText(qIndexEl, `共 ${state.total} 题`);
      setText(promptEl, '全部答完啦！');
      setText(stemEl, `${state.correct} / ${state.total}`);
    }
    renderVisual(q);
    renderOptions(q);

    if (state.status === 'playing' && state.answered && q) {
      setText(
        explainEl,
        state.lastCorrect ? `✓ ${q.explain}` : `✗ 正确答案是「${q.options[q.answer]}」 · ${q.explain}`,
      );
      explainEl.classList.toggle('is-good', state.lastCorrect);
      explainEl.classList.toggle('is-bad', !state.lastCorrect);
    } else {
      setText(explainEl, state.status === 'done' ? '本局结束，点击「再来一局」换一批题目' : '选一个答案吧，答完会告诉你为什么');
      explainEl.classList.remove('is-good', 'is-bad');
    }

    nextBtn.hidden = !(state.answered && state.status === 'playing');
    setText(nextBtn, state.index + 1 >= state.total ? '查看成绩 →' : '下一题 →');

    stageEl.dataset.status = state.status;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.age = state.age;
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.answered = state.answered ? '1' : '0';
    stageEl.dataset.picked = String(state.picked);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastCorrect = state.answered ? (state.lastCorrect ? '1' : '0') : '';
    stageEl.dataset.lastPicked = String(state.lastPicked);
    stageEl.dataset.lastAnswer = String(state.lastAnswer);
    stageEl.dataset.questionId = q ? q.id : '';
    stageEl.dataset.kind = q ? q.kind : '';
    stageEl.dataset.stem = q ? q.stem : '';
    stageEl.dataset.answer = q ? String(q.answer) : '-1';
    stageEl.dataset.optionCount = q ? String(q.options.length) : '0';
    stageEl.dataset.best = String(best);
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
    const secs = Math.max(1, Math.round(state.elapsedMs / 1000));
    const ratio = state.total > 0 ? state.correct / state.total : 0;
    setText(modalEyebrow, 'ALL DONE');
    setText(
      modalTitle,
      ratio >= 1 ? '全对！太厉害了！' : ratio >= 0.7 ? '答得真不错！' : '全部答完啦！',
    );
    setText(
      modalText,
      `${KIDS_MATH_AGE_LONG[state.age]} · 答对 ${state.correct}/${state.total} 题 · 最高连对 ${state.bestStreak} · 用时 ${secs} 秒${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && state.score > 0) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function handleResult(res: ResultKidsMath): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('pick-correct')) {
      sfx.play('success', { semitone: Math.min(6, Math.max(0, state.streak - 1)) });
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
      pulseClass(streakEl, 'is-bumped');
    } else if (ev.includes('pick-wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(stemEl, 'is-shake');
    } else if (ev.includes('next')) {
      sfx.play('click');
    } else if (ev.includes('reset')) {
      sfx.play('click');
    }
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionKidsMath): void {
    if (dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchKidsMath(state, action);
    if (res.state === state) return;
    handleResult(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateKidsMath({ age: cfg.age }, newSeed());
    visualKey = '';
    render();
    chrome.toast(`${KIDS_MATH_AGE_LONG[cfg.age]} · ${state.total} 题`, 1600);
  }

  optionsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.kmt-opt');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', index: Number(btn.dataset.index) });
  });
  nextBtn.addEventListener('click', () => {
    if (state.status !== 'playing' || !state.answered) return;
    act({ type: 'next' });
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    if (state.status !== 'playing') return;
    if (!state.answered && k >= '1' && k <= '4') {
      const idx = Number(k) - 1;
      const q = currentKidsMathQuestion(state);
      if (q && idx < q.options.length) {
        e.preventDefault();
        act({ type: 'pick', index: idx });
      }
    } else if (state.answered && (k === 'Enter' || k === ' ')) {
      e.preventDefault();
      if (!e.repeat) act({ type: 'next' });
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status !== 'playing' || dialog.isOpen) return;
        const res = dispatchKidsMath(state, { type: 'tick', ms: dtMs });
        if (res.state !== state) state = res.state;
      },
      render: () => {},
      onError: (error) => console.error('[kids-math] loop error', error),
    },
    { fixedStepMs: 1000 / 6, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}