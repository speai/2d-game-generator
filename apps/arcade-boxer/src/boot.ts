import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { burstFx, createFxState, popFx, shakeFx, stepFx, type FxState } from '@games/fx';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  FxDomRenderer,
  applyFxShake,
  hapticCue,
  newSeed,
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import { accuracyPercent, type TimingGrade } from '@games/timing';
import {
  BOXER_ACTION_LABEL,
  BOXER_DIFFS,
  BOXER_DURATION_LABEL,
  arcadeBoxerSummary,
  createStateArcadeBoxer,
  dispatchArcadeBoxer,
  normalizeConfigArcadeBoxer,
  type ArcadeBoxerEvent,
  type BoxerAction,
  type StateArcadeBoxer,
} from '@games/kernel-arcade-boxer';

export interface GameArcadeBoxerOptions {
  difficulty?: string;
  duration?: string;
}

export interface BootArcadeBoxerConfig {
  brand: BrandConfig;
  game?: GameArcadeBoxerOptions;
}

const GRADE_LABEL: Record<TimingGrade, string> = {
  perfect: '完美',
  good: '不错',
  ok: '还行',
  miss: '错过',
};

const CUE_ARROW: Record<BoxerAction, string> = {
  'dodge-left': '←',
  'dodge-right': '→',
  punch: '✦',
};

const KEY_TO_ACTION: Readonly<Record<string, BoxerAction>> = {
  ArrowLeft: 'dodge-left',
  a: 'dodge-left',
  ArrowRight: 'dodge-right',
  d: 'dodge-right',
  ' ': 'punch',
  Spacebar: 'punch',
  j: 'punch',
  ArrowDown: 'punch',
};

const ANIM_CLASSES = ['is-punch', 'is-dodge-left', 'is-dodge-right', 'is-hit', 'is-hurt', 'is-windup', 'is-attack'] as const;

function sanitizeBest(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  if (raw && typeof raw === 'object') {
    const score = (raw as { score?: unknown }).score;
    if (typeof score === 'number' && Number.isFinite(score) && score > 0) return Math.floor(score);
  }
  return 0;
}

export function bootArcadeBoxer({ brand, game }: BootArcadeBoxerConfig): void {
  const cfg = normalizeConfigArcadeBoxer(game);
  const diffSpec = BOXER_DIFFS[cfg.difficulty];
  const durationLabel = BOXER_DURATION_LABEL[cfg.duration];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'arcade' });
  const bestSlot = `arcade-boxer:best:${cfg.difficulty}:${cfg.duration}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, 0));

  const stageEl = $('#stage');
  const arenaEl = $('#arena');
  const fxLayer = $('#fx-layer');
  const playerEl = $('#player');
  const enemyEl = $('#enemy');
  const cueEl = $('#cue');
  const cueArrowEl = $('#cue-arrow');
  const cueTextEl = $('#cue-text');
  const cueTimerEl = $('#cue-timer');
  const hpFillEl = $('#hp-fill');
  const hpTrackEl = $('#hp-track');
  const hpNumEl = $('#hp-num');
  const heartsEl = $('#hearts');
  const heartEls = [...heartsEl.querySelectorAll<HTMLElement>('.box-heart')];
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const accuracyEl = $('#accuracy');
  const bestEl = $('#best');
  const timerEl = $('#timer');
  const statusEl = $('#status');
  const modeTagEl = $('#mode-tag');
  const actionsEl = $('.box-actions');
  const actEls = [...actionsEl.querySelectorAll<HTMLButtonElement>('.box-act')];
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

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(11, reduced ? 0 : 1);
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  let state: StateArcadeBoxer = createStateArcadeBoxer(cfg, newSeed());
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  modeTagEl.textContent = `${diffSpec.name} · ${durationLabel}`;
  modeTagEl.title = diffSpec.hint;

  const animTimers = new Map<HTMLElement, number>();
  function clearAnims(): void {
    for (const t of animTimers.values()) window.clearTimeout(t);
    animTimers.clear();
    playerEl.classList.remove(...ANIM_CLASSES);
    enemyEl.classList.remove(...ANIM_CLASSES);
  }
  function playAnim(el: Element, cls: string, ms: number): void {
    const target = el as HTMLElement;
    const old = animTimers.get(target);
    if (old !== undefined) window.clearTimeout(old);
    target.classList.remove(...ANIM_CLASSES);
    void target.offsetWidth;
    target.classList.add(cls);
    animTimers.set(
      target,
      window.setTimeout(() => {
        target.classList.remove(cls);
        animTimers.delete(target);
      }, ms),
    );
  }

  function pulseAction(action: BoxerAction, ms = 120): void {
    const btn = actEls.find((b) => b.dataset.action === action);
    if (!btn) return;
    btn.classList.add('is-down');
    window.setTimeout(() => btn.classList.remove('is-down'), ms);
  }

  function renderCue(): void {
    const cue = state.activeCue;
    cueEl.classList.toggle('is-active', !!cue);
    cueEl.classList.toggle('is-left', cue?.kind === 'dodge-left');
    cueEl.classList.toggle('is-right', cue?.kind === 'dodge-right');
    cueEl.classList.toggle('is-punch', cue?.kind === 'punch');
    for (const btn of actEls) btn.classList.toggle('is-cued', !!cue && btn.dataset.action === cue.kind);
    if (cue) {
      setText(cueArrowEl, CUE_ARROW[cue.kind]);
      setText(cueTextEl, BOXER_ACTION_LABEL[cue.kind]);
      const remain = Math.max(0, cue.atMs + state.windows.ok - state.timeMs);
      const pct = Math.max(0, Math.min(100, (remain / Math.max(1, state.windows.ok)) * 100));
      cueTimerEl.style.width = `${pct.toFixed(1)}%`;
    } else {
      setText(cueArrowEl, '·');
      setText(cueTextEl, '看招…');
      cueTimerEl.style.width = '0%';
    }
  }

  function statusText(): string {
    if (state.status === 'done') {
      if (state.endedReason === 'ko-win') return 'KO 获胜！漂亮的一局';
      if (state.endedReason === 'ko-loss') return '被击倒了，再试一次吧';
      if (state.won) return '时间到，判定获胜！';
      return '时间到，惜败一局';
    }
    switch (state.lastEvent) {
      case 'spawn': {
        const kind = state.activeCue?.kind ?? state.lastKind;
        return `对手出招：${kind ? BOXER_ACTION_LABEL[kind as BoxerAction] : '准备'}！`;
      }
      case 'hit': {
        const grade = state.lastGrade ? GRADE_LABEL[state.lastGrade] : '';
        const combo = state.combo.combo >= 2 ? ` · 连击 ${state.combo.combo}` : '';
        return `${grade}命中 · 伤害 ${state.lastDamage}${combo}`;
      }
      case 'miss':
        return state.lastAuto ? `超时挨了一拳，还剩 ${state.hearts} 颗心` : '错过招式，挨了一拳';
      case 'wrong':
        return `按错了，挨了一拳，还剩 ${state.hearts} 颗心`;
      case 'empty':
        return '还没出招，看准提示再按';
      default:
        return '看准提示，在最佳时机按下动作';
    }
  }

  function renderHud(): void {
    const acc = accuracyPercent(state.accuracy);
    setText(scoreEl, String(state.score));
    setText(comboEl, String(state.combo.combo));
    setText(accuracyEl, `${Math.round(acc)}%`);
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    setText(modalBest, String(best));
    stageEl.dataset.accuracyHud = acc.toFixed(1);
    stageEl.dataset.best = String(best);
  }

  function syncFrame(): void {
    const remainMs = Math.max(0, state.totalMs - state.timeMs);
    const remainSec = Math.max(0, Math.ceil(remainMs / 1000));
    setText(timerEl, `${remainSec}s`);
    const hpPct = state.opponentMaxHp > 0 ? Math.max(0, Math.min(100, (state.opponentHp / state.opponentMaxHp) * 100)) : 0;
    hpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    hpFillEl.classList.toggle('is-low', hpPct <= 30);
    hpTrackEl.setAttribute('aria-valuenow', String(Math.round(hpPct)));
    setText(hpNumEl, String(state.opponentHp));
    heartEls.forEach((el, i) => el.classList.toggle('is-lost', i >= state.hearts));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    renderCue();

    const cue = state.activeCue;
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.remainingMs = String(Math.round(remainMs));
    stageEl.dataset.progress = String(Math.min(100, Math.floor((state.timeMs / Math.max(1, state.totalMs)) * 100)));
    stageEl.dataset.cueActive = cue ? '1' : '0';
    stageEl.dataset.cueKind = cue ? cue.kind : '';
    stageEl.dataset.cueLabel = cue ? BOXER_ACTION_LABEL[cue.kind] : '';
    stageEl.dataset.cueAtMs = cue ? String(cue.atMs) : '';
    stageEl.dataset.cueRemainMs = cue ? String(Math.max(0, Math.round(cue.atMs + state.windows.ok - state.timeMs))) : '';
    stageEl.dataset.cueWindowMs = String(state.windows.ok);
    stageEl.dataset.opponentHp = String(state.opponentHp);
    stageEl.dataset.opponentMaxHp = String(state.opponentMaxHp);
    stageEl.dataset.hpPct = hpPct.toFixed(1);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.maxHearts = String(state.maxHearts);
    stageEl.dataset.combo = String(state.combo.combo);
    stageEl.dataset.maxCombo = String(state.combo.best);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.accuracy = accuracyPercent(state.accuracy).toFixed(1);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function render(): void {
    renderHud();
    renderCue();
    stageEl.dataset.status = state.status;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.won = state.won ? '1' : '0';
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.duration = state.duration;
    stageEl.dataset.totalMs = String(state.totalMs);
    stageEl.dataset.reason = state.endedReason;
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastCueId = String(state.lastCueId);
    stageEl.dataset.lastAction = state.lastAction;
    stageEl.dataset.lastKind = state.lastKind;
    stageEl.dataset.lastGrade = state.lastGrade;
    stageEl.dataset.lastOffsetMs = String(state.lastOffsetMs);
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastDamage = String(state.lastDamage);
    stageEl.dataset.lastAuto = String(state.lastAuto);
    stageEl.dataset.lastHearts = String(state.lastHearts);
    stageEl.dataset.lastOpponentHp = String(state.lastOpponentHp);
    stageEl.dataset.hits = String(state.hits);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.wrongs = String(state.wrongs);
    stageEl.dataset.perfects = String(state.perfects);
    stageEl.dataset.goods = String(state.goods);
    stageEl.dataset.oks = String(state.oks);
    stageEl.dataset.cuesSpawned = String(state.cuesSpawned);
    stageEl.dataset.modeTag = `${diffSpec.name} · ${durationLabel}`;
    stageEl.dataset.lastActionLabel = state.lastAction ? BOXER_ACTION_LABEL[state.lastAction] : '';
    syncFrame();
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const summary = arcadeBoxerSummary(state);
    const isRecord = state.score > best && state.score > 0;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    const end = state.endedReason;
    let eyebrow = 'RESULT';
    let title = '时间到！';
    if (end === 'ko-win') {
      eyebrow = 'KO WIN';
      title = 'KO！漂亮取胜';
    } else if (end === 'ko-loss') {
      eyebrow = 'KO LOSS';
      title = '被击倒啦';
    } else if (state.won) {
      eyebrow = 'DECISION WIN';
      title = '时间到 · 判定获胜';
    } else {
      eyebrow = 'DECISION LOSS';
      title = '时间到 · 惜败';
    }
    setText(modalEyebrow, eyebrow);
    setText(modalTitle, title);
    setText(
      modalText,
      `${diffSpec.name}难度 · ${durationLabel} · 对手剩余 ${summary.opponentHp}/${summary.opponentMaxHp} 血 · 完美 ${summary.perfects} / 不错 ${summary.goods} / 还行 ${summary.oks} / 被击中 ${summary.misses} · 最高连击 ${summary.maxCombo} · 准确率 ${summary.accuracy.toFixed(1)}%${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord) {
      sfx.play('record');
      hapticCue('record');
    } else if (state.won) {
      sfx.play('win');
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('fail');
    }
  }

  function handleEvents(events: ArcadeBoxerEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'spawn') {
        playAnim(enemyEl, 'is-windup', 260);
        pulseClass(cueEl, 'is-pop');
        sfx.play('flip', { semitone: ev.kind === 'punch' ? 5 : ev.kind === 'dodge-left' ? 0 : 2 });
        hapticCue('tap');
      } else if (ev.type === 'hit') {
        const grade = ev.grade;
        const perfect = grade === 'perfect';
        if (ev.action === 'punch') {
          playAnim(playerEl, 'is-punch', 230);
          playAnim(enemyEl, 'is-hit', 280);
          fx = burstFx(fx, {
            x: 72,
            y: 37,
            preset: perfect ? 'spark' : 'merge',
            count: perfect ? 12 : 7,
            colors: ['#fde047', '#fb923c', '#ffffff', '#f97316'],
            power: perfect ? 1.15 : 0.85,
          });
          fx = popFx(fx, `${GRADE_LABEL[grade]} -${ev.damage}`, {
            x: 71,
            y: 24,
            tone: perfect ? 'gold' : grade === 'good' ? 'good' : 'info',
            lifeMs: 760,
          });
        } else {
          playAnim(playerEl, ev.action === 'dodge-left' ? 'is-dodge-left' : 'is-dodge-right', 230);
          playAnim(enemyEl, 'is-hit', 190);
          fx = burstFx(fx, {
            x: ev.action === 'dodge-left' ? 26 : 32,
            y: 44,
            preset: perfect ? 'twinkle' : 'merge',
            count: perfect ? 10 : 6,
            colors: ['#7dd3fc', '#e0f2fe', '#ffffff', '#38bdf8'],
            power: 0.9,
          });
          fx = popFx(fx, `${GRADE_LABEL[grade]} -${ev.damage}`, {
            x: 28,
            y: 25,
            tone: perfect ? 'gold' : grade === 'good' ? 'good' : 'info',
            lifeMs: 760,
          });
        }
        sfx.play(perfect ? 'hit' : grade === 'good' ? 'score' : 'tick', { semitone: Math.min(12, ev.combo) });
        hapticCue(perfect && ev.combo >= 3 ? 'combo' : 'hit');
        pulseClass(scoreEl, 'is-bumped');
        if (perfect) pulseClass(comboEl, 'is-bumped');
      } else if (ev.type === 'wrong' || ev.type === 'miss') {
        playAnim(enemyEl, 'is-attack', 260);
        playAnim(playerEl, 'is-hurt', 280);
        fx = shakeFx(fx, ev.type === 'wrong' ? 3 : 2.4, 190);
        fx = burstFx(fx, {
          x: 26,
          y: 40,
          preset: 'hit',
          count: 9,
          colors: ['#ef4444', '#fca5a5', '#ffffff', '#f97316'],
          power: 1,
        });
        fx = popFx(fx, ev.type === 'wrong' ? '按错 -1♥' : '超时 -1♥', { x: 28, y: 26, tone: 'bad', lifeMs: 780 });
        sfx.play(ev.type === 'wrong' ? 'fail' : 'miss');
        hapticCue('fail');
      } else if (ev.type === 'empty') {
        sfx.play('tick');
        hapticCue('tap');
      } else if (ev.type === 'done') {
        finishRound();
      }
    }
  }

  function act(action: BoxerAction): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    pulseAction(action);
    const res = dispatchArcadeBoxer(state, { type: 'act', action });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    render();
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    clearAnims();
    state = createStateArcadeBoxer(cfg, newSeed());
    fx = createFxState(11, reduced ? 0 : 1);
    fxRenderer.clear();
    render();
    fxRenderer.render(fx);
    chrome.toast(`${diffSpec.name}难度 · ${durationLabel} · 对手 ${state.opponentMaxHp} 血`, 1600);
  }

  actEls.forEach((btn) => {
    const action = btn.dataset.action as BoxerAction | undefined;
    if (!action) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      act(action);
    });
    btn.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      act(action);
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    const action = KEY_TO_ACTION[k] ?? KEY_TO_ACTION[k.toLowerCase()];
    if (action) {
      e.preventDefault();
      if (e.repeat) return;
      pulseAction(action);
      act(action);
    }
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (dialog.isOpen || state.status !== 'playing') return;
        const res = dispatchArcadeBoxer(state, { type: 'tick', ms: dtMs });
        if (res.state !== state) {
          state = res.state;
          handleEvents(res.events);
          render();
        }
        if (dialog.isOpen) return;
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(arenaEl, fx);
        renderHud();
        syncFrame();
      },
      render: () => {},
      onError: (error) => console.error('[arcade-boxer] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}