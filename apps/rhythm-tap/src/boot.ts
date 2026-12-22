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
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import { accuracyPercent, accuracyRank, type RhythmRank, type TimingGrade } from '@games/timing';
import {
  RHYTHM_TAP_DIFFS,
  RHYTHM_TAP_GRADE_LABEL,
  RHYTHM_TAP_LANES,
  RHYTHM_TAP_LANE_ARROWS,
  RHYTHM_TAP_SONGS,
  createStateRhythmTap,
  dispatchRhythmTap,
  normalizeConfigRhythmTap,
  rhythmTapSummary,
  type RhythmTapResult,
  type StateRhythmTap,
} from '@games/kernel-rhythm-tap';

export interface GameRhythmTapOptions {
  song?: string;
  difficulty?: string;
}

export interface BootRhythmTapConfig {
  brand: BrandConfig;
  game?: GameRhythmTapOptions;
}

interface BestRecord {
  score: number;
  rank: RhythmRank;
  accuracy: number;
  maxCombo: number;
  fullCombo: boolean;
}

const NOTE_WINDOW_MS = 2400;
const NOTE_TOP_Y = 4;
const HIT_Y = 90;
const KEY_TO_LANE: Readonly<Record<string, number>> = {
  a: 0,
  s: 1,
  d: 2,
  f: 3,
  ArrowLeft: 0,
  ArrowDown: 1,
  ArrowUp: 2,
  ArrowRight: 3,
};

const LANE_COLORS = ['#a78bfa', '#38bdf8', '#fbbf24', '#f472b6'] as const;

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const rank: RhythmRank = o.rank === 'S' || o.rank === 'A' || o.rank === 'B' || o.rank === 'C' ? o.rank : 'C';
  return {
    score: Math.floor(o.score),
    rank,
    accuracy: typeof o.accuracy === 'number' && Number.isFinite(o.accuracy) ? Math.max(0, Math.min(100, o.accuracy)) : 0,
    maxCombo: typeof o.maxCombo === 'number' && Number.isFinite(o.maxCombo) ? Math.max(0, Math.floor(o.maxCombo)) : 0,
    fullCombo: o.fullCombo === true,
  };
}

function yFor(atMs: number, nowMs: number): number {
  return NOTE_TOP_Y + (1 - (atMs - nowMs) / NOTE_WINDOW_MS) * (HIT_Y - NOTE_TOP_Y);
}

function laneLeft(lane: number): number {
  return ((lane + 0.5) / RHYTHM_TAP_LANES) * 100;
}

export function bootRhythmTap({ brand, game }: BootRhythmTapConfig): void {
  const cfg = normalizeConfigRhythmTap(game);
  const songSpec = RHYTHM_TAP_SONGS[cfg.song];
  const diffSpec = RHYTHM_TAP_DIFFS[cfg.difficulty];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `rhythm-tap:best:${cfg.song}:${cfg.difficulty}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const arenaEl = $('#arena');
  const notesLayer = $('#notes-layer');
  const fxLayer = $('#fx-layer');
  const keysEl = $('#keys');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const accuracyEl = $('#accuracy');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const progressEl = $('#progress');
  const modeTagEl = $('#mode-tag');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const laneEls = [...document.querySelectorAll<HTMLElement>('.rht-lane')];
  const keyEls = [...keysEl.querySelectorAll<HTMLButtonElement>('.rht-key')];

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(7, reduced ? 0 : 1);
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  let state: StateRhythmTap = createStateRhythmTap(cfg);
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        return false;
      },
    },
  });

  modeTagEl.textContent = `${songSpec.name} · ${diffSpec.name}`;
  modeTagEl.title = `${songSpec.subtitle} · ${diffSpec.hint}`;

  interface NoteNode {
    el: HTMLElement;
    kind: 'tap' | 'hold' | 'active';
    fill?: HTMLElement;
  }
  const noteNodes = new Map<string, NoteNode>();

  function createNoteNode(kind: NoteNode['kind'], lane: number, arrow: string): NoteNode {
    const el = document.createElement('div');
    el.dataset.lane = String(lane);
    if (kind === 'tap') {
      el.className = `rht-note rht-note--tap rht-note--l${lane}`;
      const cap = document.createElement('span');
      cap.className = 'rht-note__cap';
      cap.textContent = arrow;
      el.appendChild(cap);
      return { el, kind };
    }
    if (kind === 'hold') {
      el.className = `rht-note rht-note--hold rht-note--l${lane}`;
      const body = document.createElement('span');
      body.className = 'rht-note__body';
      const cap = document.createElement('span');
      cap.className = 'rht-note__cap rht-note__cap--hold';
      cap.textContent = arrow;
      el.append(body, cap);
      return { el, kind };
    }
    el.className = `rht-note rht-note--active rht-note--l${lane}`;
    const fill = document.createElement('span');
    fill.className = 'rht-note__fill';
    const cap = document.createElement('span');
    cap.className = 'rht-note__cap rht-note__cap--hold';
    cap.textContent = arrow;
    el.append(fill, cap);
    return { el, kind, fill };
  }

  function renderNotes(): void {
    const now = state.timeMs;
    const seen = new Set<string>();
    for (const n of state.notes) {
      const arrow = RHYTHM_TAP_LANE_ARROWS[n.lane] ?? '•';
      const left = laneLeft(n.lane);
      if (n.status === 'pending') {
        const headY = yFor(n.atMs, now);
        if (n.kind === 'tap') {
          if (headY < -6 || headY > HIT_Y + 14) continue;
          const key = `t${n.id}`;
          seen.add(key);
          let node = noteNodes.get(key);
          if (!node) {
            node = createNoteNode('tap', n.lane, arrow);
            noteNodes.set(key, node);
            notesLayer.appendChild(node.el);
          }
          node.el.style.left = `${left.toFixed(2)}%`;
          node.el.style.top = `${headY.toFixed(2)}%`;
        } else {
          const tailY = yFor(n.atMs + n.durationMs, now);
          if (headY < -8 || tailY > HIT_Y + 16) continue;
          const key = `h${n.id}`;
          seen.add(key);
          let node = noteNodes.get(key);
          if (!node) {
            node = createNoteNode('hold', n.lane, arrow);
            noteNodes.set(key, node);
            notesLayer.appendChild(node.el);
          }
          const top = Math.min(headY, tailY);
          const height = Math.max(3, Math.abs(headY - tailY));
          node.el.style.left = `${left.toFixed(2)}%`;
          node.el.style.top = `${top.toFixed(2)}%`;
          node.el.style.height = `${height.toFixed(2)}%`;
        }
      } else if (n.status === 'active') {
        const hold = state.activeHolds.find((h) => h.noteId === n.id);
        const key = `a${n.id}`;
        seen.add(key);
        let node = noteNodes.get(key);
        if (!node) {
          node = createNoteNode('active', n.lane, arrow);
          noteNodes.set(key, node);
          notesLayer.appendChild(node.el);
        }
        const remain = hold ? Math.max(0, Math.min(1, (hold.endMs - now) / Math.max(1, hold.endMs - hold.startMs))) : 0;
        const height = 6 + remain * 15;
        node.el.style.left = `${left.toFixed(2)}%`;
        node.el.style.top = `${HIT_Y}%`;
        node.el.style.height = `${height.toFixed(2)}%`;
        if (node.fill) {
          const prog = 1 - remain;
          node.fill.style.height = `${(prog * 100).toFixed(1)}%`;
        }
      }
    }
    for (const [key, node] of noteNodes) {
      if (!seen.has(key)) {
        node.el.remove();
        noteNodes.delete(key);
      }
    }
  }

  function statusText(): string {
    const summary = rhythmTapSummary(state);
    if (state.status === 'done') return `曲终！评级 ${summary.rank} · 准确率 ${summary.accuracy.toFixed(1)}%`;
    switch (state.lastEvent) {
      case 'hit':
      case 'hold-end': {
        const grade = state.lastGrade ? RHYTHM_TAP_GRADE_LABEL[state.lastGrade] : '';
        const combo = state.combo.combo >= 2 ? ` · 连击 ${state.combo.combo}` : '';
        return `${grade} +${state.lastPoints}${combo}`;
      }
      case 'hold-start':
        return '按住不放，撑到长条尾部';
      case 'miss':
        return state.lastAuto ? '错过一个音符，稳住节奏' : '错过一个音符';
      case 'empty':
        return '空拍了，等音符到判定线再按';
      default:
        return '音符到达判定线时敲击，长条音符要按住';
    }
  }

  function renderStats(): void {
    const acc = accuracyPercent(state.accuracy);
    const rank = accuracyRank(state.accuracy);
    setText(scoreEl, String(state.score));
    setText(comboEl, String(state.combo.combo));
    setText(accuracyEl, `${acc.toFixed(1)}%`);
    setText(bestEl, String(best ? best.score : 0));
    setText(statusEl, statusText());
    setText(progressEl, `${Math.min(100, Math.floor((state.timeMs / Math.max(1, state.finishAtMs)) * 100))}%`);
    setText(modalBest, String(best ? best.score : 0));
    stageEl.dataset.rank = rank;
    stageEl.dataset.accuracyHud = acc.toFixed(1);
    stageEl.dataset.best = String(best ? best.score : 0);
    stageEl.dataset.bestRank = best ? best.rank : '';
  }

  function syncFrame(): void {
    renderNotes();
    const pct = Math.min(100, Math.floor((state.timeMs / Math.max(1, state.finishAtMs)) * 100));
    setText(progressEl, `${Math.min(100, Math.floor((state.timeMs / Math.max(1, state.finishAtMs)) * 100))}%`);
    for (let i = 0; i < RHYTHM_TAP_LANES; i++) {
      const down = state.laneHeld[i] === true;
      laneEls[i]?.classList.toggle('is-down', down);
      keyEls[i]?.classList.toggle('is-down', down);
    }
    const pending = state.notes.filter((n) => n.status === 'pending').sort((a, b) => a.atMs - b.atMs);
    const first = pending[0];
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.progress = String(pct);
    stageEl.dataset.laneHeld = state.laneHeld.map((h) => (h ? '1' : '0')).join('');
    stageEl.dataset.noteCount = String(noteNodes.size);
    stageEl.dataset.pendingCount = String(pending.length);
    stageEl.dataset.nextId = first ? String(first.id) : '';
    stageEl.dataset.nextAt = first ? String(first.atMs) : '';
    stageEl.dataset.nextLane = first ? String(first.lane) : '';
    stageEl.dataset.nextKind = first ? first.kind : '';
    stageEl.dataset.nextDur = first ? String(first.durationMs) : '';
    stageEl.dataset.activeHolds = state.activeHolds.map((h) => `${h.lane}:${h.endMs}`).join('|');
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function render(): void {
    renderStats();
    renderNotes();
    stageEl.dataset.status = state.status;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.song = state.song;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.durationMs = String(Math.round(state.finishAtMs));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo.combo);
    stageEl.dataset.maxCombo = String(state.combo.best);
    stageEl.dataset.accuracy = accuracyPercent(state.accuracy).toFixed(1);
    stageEl.dataset.rank = accuracyRank(state.accuracy);
    stageEl.dataset.judged = String(state.judged);
    stageEl.dataset.totalNotes = String(state.totalNotes);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastNoteId = String(state.lastNoteId);
    stageEl.dataset.lastLane = String(state.lastLane);
    stageEl.dataset.lastGrade = state.lastGrade;
    stageEl.dataset.lastOffsetMs = String(state.lastOffsetMs);
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastAuto = String(state.lastAuto);
    stageEl.dataset.modeTag = `${songSpec.name} · ${diffSpec.name}`;
    stageEl.dataset.bpm = String(state.bpm);
    syncFrame();
  }

  function fxColorForLane(lane: number): readonly string[] {
    return [LANE_COLORS[lane] ?? '#a78bfa', '#ffffff', '#fde047', '#38bdf8'];
  }

  function burstAt(lane: number, preset: 'spark' | 'merge' | 'coin' | 'twinkle', count: number, y = HIT_Y - 7): void {
    fx = burstFx(fx, {
      x: laneLeft(lane),
      y,
      preset,
      count: Math.max(1, count),
      colors: fxColorForLane(lane),
      power: preset === 'spark' ? 1.1 : 0.85,
    });
  }

  function popAt(lane: number, text: string, tone: 'good' | 'bad' | 'info' | 'gold', y = HIT_Y - 13): void {
    fx = popFx(fx, text, { x: laneLeft(lane), y, tone, lifeMs: 720 });
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const summary = rhythmTapSummary(state);
    const isRecord = state.score > (best ? best.score : 0);
    if (isRecord) {
      best = {
        score: state.score,
        rank: summary.rank,
        accuracy: summary.accuracy,
        maxCombo: summary.maxCombo,
        fullCombo: summary.fullCombo,
      };
      store.save(bestSlot, best);
    }
    const counts = summary.counts;
    setText(modalEyebrow, `${summary.rank} RANK`);
    setText(
      modalTitle,
      summary.allPerfect
        ? '全完美！天籁之音'
        : summary.fullCombo
          ? '全连击！太稳了'
          : summary.rank === 'S'
            ? 'S 级演奏！'
            : summary.rank === 'A'
              ? '节奏很棒！'
              : summary.rank === 'B'
                ? '稳稳通关！'
                : '完整跳完啦！',
    );
    setText(
      modalText,
      `${songSpec.name} · ${diffSpec.name}难度 · 准确率 ${summary.accuracy.toFixed(1)}% · 最高连击 ${summary.maxCombo}/${summary.totalNotes} · 完美 ${counts.perfect} / 不错 ${counts.good} / 还行 ${counts.ok} / 错过 ${counts.miss}${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best ? best.score : 0));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && state.score > 0) {
      sfx.play('record');
      hapticCue('record');
    } else if (summary.allPerfect || summary.fullCombo) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function handleEvents(events: RhythmTapResult['events']): void {
    let autoMisses = 0;
    for (const ev of events) {
      if (ev.type === 'hit') {
        const perfect = ev.grade === 'perfect';
        burstAt(ev.lane, perfect ? 'spark' : 'merge', perfect ? 11 : 7);
        popAt(ev.lane, `${RHYTHM_TAP_GRADE_LABEL[ev.grade as TimingGrade]} +${ev.points}`, perfect ? 'gold' : ev.grade === 'good' ? 'good' : 'info');
        sfx.play(perfect ? 'score' : 'tick', { semitone: Math.min(10, ev.combo) });
        hapticCue(perfect ? (ev.combo >= 5 ? 'combo' : 'hit') : 'tap');
        if (perfect) pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'hold-start') {
        burstAt(ev.lane, 'merge', 8);
        popAt(ev.lane, '按住', 'info');
        sfx.play('select', { semitone: ev.lane * 2 });
        hapticCue('tap');
      } else if (ev.type === 'hold-end') {
        const perfect = ev.grade === 'perfect';
        burstAt(ev.lane, 'coin', perfect ? 12 : 7);
        popAt(ev.lane, `${RHYTHM_TAP_GRADE_LABEL[ev.grade as TimingGrade]} +${ev.points}`, perfect ? 'gold' : 'good');
        sfx.play(perfect ? 'gold' : 'success', { semitone: ev.lane * 2 });
        hapticCue(perfect ? 'combo' : 'success');
      } else if (ev.type === 'miss') {
        autoMisses += 1;
        if (autoMisses <= 2) {
          fx = shakeFx(fx, ev.auto ? 1.4 : 1.8, 140);
          popAt(ev.lane, '错过', 'bad');
          if (autoMisses === 1) sfx.play('miss');
          hapticCue('fail');
        }
      } else if (ev.type === 'empty') {
        sfx.play('tick', { semitone: 0 });
        hapticCue('tap');
      } else if (ev.type === 'done') {
        finishRound();
      }
    }
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateRhythmTap(cfg);
    fx = createFxState(7, reduced ? 0 : 1);
    fxRenderer.clear();
    noteNodes.forEach((n) => n.el.remove());
    noteNodes.clear();
    render();
    fxRenderer.render(fx);
    chrome.toast(`${songSpec.name} · ${diffSpec.name}难度 · ${state.totalNotes} 个音符`, 1600);
  }

  function pressLane(lane: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchRhythmTap(state, { type: 'press', lane });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    render();
  }

  function releaseLane(lane: number): void {
    if (state.status !== 'playing') return;
    const res = dispatchRhythmTap(state, { type: 'release', lane });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    render();
  }

  const activePointers = new Map<number, number>();
  keyEls.forEach((btn, lane) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, lane);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      pressLane(lane);
    });
    const end = (e: PointerEvent) => {
      const heldLane = activePointers.get(e.pointerId);
      if (heldLane === undefined) return;
      activePointers.delete(e.pointerId);
      releaseLane(heldLane);
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
    btn.addEventListener('click', (e) => {
      // Keyboard / screen-reader activation (detail === 0): pulse the lane briefly.
      if (e.detail !== 0) return;
      pressLane(lane);
      window.setTimeout(() => releaseLane(lane), 70);
    });
  });
  window.addEventListener('pointerup', (e) => {
    const heldLane = activePointers.get(e.pointerId);
    if (heldLane === undefined) return;
    activePointers.delete(e.pointerId);
    releaseLane(heldLane);
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    const lane = KEY_TO_LANE[k] ?? KEY_TO_LANE[k.toLowerCase()];
    if (lane !== undefined) {
      e.preventDefault();
      if (e.repeat) return;
      pressLane(lane);
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key;
    const lane = KEY_TO_LANE[k] ?? KEY_TO_LANE[k.toLowerCase()];
    if (lane !== undefined) releaseLane(lane);
  });

  window.addEventListener('blur', () => {
    activePointers.clear();
    for (let lane = 0; lane < RHYTHM_TAP_LANES; lane++) {
      if (state.laneHeld[lane]) releaseLane(lane);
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
        const res = dispatchRhythmTap(state, { type: 'tick', ms: dtMs });
        if (res.state !== state) {
          state = res.state;
          handleEvents(res.events);
          render();
        }
        if (dialog.isOpen) return;
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(arenaEl, fx);
        syncFrame();
      },
      render: () => {},
      onError: (error) => console.error('[rhythm-tap] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}