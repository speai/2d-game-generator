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
  createStateMemory,
  dispatchMemory,
  normalizeConfigMemory,
  memoryLitMs,
  memorySpeedMs,
  type ConfigMemory,
  type MemoryPace,
  type MemoryTimbre,
  type StateMemory,
} from '@games/kernel-rhythm-memory';

export interface GameMemoryOptions {
  timbre?: MemoryTimbre;
  pace?: MemoryPace;
}

export interface BootMemoryConfig {
  brand: BrandConfig;
  game?: GameMemoryOptions;
}

const TIMBRE_LABEL: Record<MemoryTimbre, string> = { wood: '木琴', glass: '玻璃', bubble: '泡泡' };
const PACE_LABEL: Record<MemoryPace, string> = { calm: '舒缓', brisk: '轻快' };
const TIMBRE_CUE: Record<MemoryTimbre, string> = { wood: 'place', glass: 'tick', bubble: 'spawn' };
const PAD_SEMITONES = [0, 4, 7, 12];

export function bootMemory({ brand, game }: BootMemoryConfig): void {
  const cfg: ConfigMemory = normalizeConfigMemory(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `rhythm-memory:best:${cfg.timbre}:${cfg.pace}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const padsEl = $('#pads');
  const padEls = Array.from(padsEl.querySelectorAll<HTMLButtonElement>('.memory-pad'));
  const statusEl = $('#memory-status');
  const scoreEl = $('#score');
  const roundEl = $('#round');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateMemory = createStateMemory(newSeed(), cfg);
  let timers: number[] = [];
  let showToken = 0;
  let roundToken = 0;
  let inputLocked = true;
  let endTimer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function clearTimers(): void {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  }

  function clearPadClasses(): void {
    for (const el of padEls) el.classList.remove('is-lit', 'is-hit', 'is-wrong', 'is-hint');
  }

  function setPadsEnabled(enabled: boolean): void {
    padsEl.classList.toggle('is-input', enabled);
    for (const el of padEls) el.disabled = !enabled;
  }

  function updateHud(): void {
    setText(scoreEl, String(state.score));
    setText(roundEl, String(state.sequence.length));
    setText(bestEl, String(best));
  }

  function flashPad(pad: number, cls: string, durationMs: number, token: number): void {
    const el = padEls[pad];
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    timers.push(
      window.setTimeout(() => {
        if (token === showToken) el.classList.remove(cls);
        else el.classList.remove(cls);
      }, durationMs),
    );
  }

  function beginShow(extraDelayMs = 0): void {
    clearTimers();
    showToken += 1;
    const token = showToken;
    inputLocked = true;
    setPadsEnabled(false);
    clearPadClasses();
    const speed = memorySpeedMs(state.config);
    const lit = memoryLitMs(state.config);
    const cue = TIMBRE_CUE[state.config.timbre];
    const start = 460 + extraDelayMs;
    setText(statusEl, extraDelayMs > 0 ? '记住下一段…' : '先看一遍…');
    state.sequence.forEach((pad, i) => {
      timers.push(
        window.setTimeout(() => {
          if (token !== showToken) return;
          flashPad(pad, 'is-lit', lit, token);
          sfx.play(cue, { semitone: PAD_SEMITONES[pad] });
        }, start + i * speed),
      );
    });
    timers.push(
      window.setTimeout(() => {
        if (token !== showToken || state.phase !== 'show') return;
        const res = dispatchMemory(state, { type: 'ready' });
        if (res.state === state) return;
        state = res.state;
        inputLocked = false;
        setPadsEnabled(true);
        updateHud();
        setText(statusEl, `轮到你了 · 0/${state.sequence.length}`);
      }, start + state.sequence.length * speed + 80),
    );
  }

  function showGameOver(): void {
    const record = state.score > bestAtStart && state.score > 0;
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(
        modalText,
        `完整复现 ${state.score} 轮 · 本轮音序长度 ${state.sequence.length}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
      if (record) sfx.play('record', { delay: 0.25 });
    }, 460);
    sfx.play('fail');
  }

  function onPad(pad: number): void {
    if (state.phase !== 'input' || inputLocked) return;
    sfx.unlock();
    const res = dispatchMemory(state, { type: 'input', pad });
    if (res.events.length === 0) return;
    state = res.state;
    const cue = TIMBRE_CUE[state.config.timbre];
    for (const ev of res.events) {
      if (ev.type === 'hit') {
        sfx.play(cue, { semitone: PAD_SEMITONES[pad] });
        hapticCue('tap');
        flashPad(pad, 'is-hit', 190, showToken);
        setText(statusEl, `轮到你了 · ${state.index}/${state.sequence.length}`);
        updateHud();
      } else if (ev.type === 'cleared') {
        sfx.play('match');
        hapticCue(ev.score >= 2 ? 'combo' : 'success');
        flashPad(pad, 'is-hit', 220, showToken);
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
        pulseClass(scoreEl, 'is-bumped');
        updateHud();
        setText(statusEl, `太棒了！下一段 ${state.sequence.length} 个音`);
        inputLocked = true;
        setPadsEnabled(false);
        beginShow(760);
        return;
      } else if (ev.type === 'wrong') {
        const clicked = padEls[ev.got];
        if (clicked) {
          clicked.classList.remove('is-wrong');
          void clicked.offsetWidth;
          clicked.classList.add('is-wrong');
        }
        const expectedEl = padEls[ev.expected];
        if (expectedEl) expectedEl.classList.add('is-hint');
        sfx.play('mismatch');
        hapticCue('fail');
        inputLocked = true;
        setPadsEnabled(false);
        setText(statusEl, '踩错节拍啦');
        updateHud();
        showGameOver();
        return;
      }
    }
  }

  function newGame(): void {
    roundToken += 1;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    clearTimers();
    showToken += 1;
    dialog.close();
    bestAtStart = best;
    state = createStateMemory(newSeed(), cfg);
    clearPadClasses();
    updateHud();
    beginShow(0);
    chrome.toast(`${TIMBRE_LABEL[cfg.timbre]}音色 · ${PACE_LABEL[cfg.pace]}节奏`, 1600);
  }

  for (const el of padEls) {
    el.addEventListener('click', () => onPad(Number(el.dataset.pad)));
  }
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (state.phase !== 'input' || inputLocked) return;
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx >= 0) {
      e.preventDefault();
      onPad(idx);
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  updateHud();
  beginShow(0);
  chrome.toast(`${TIMBRE_LABEL[cfg.timbre]}音色 · ${PACE_LABEL[cfg.pace]}节奏`, 1800);
}