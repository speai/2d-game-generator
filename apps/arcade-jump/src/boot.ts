import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  prefersReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createStateJump,
  dispatchJump,
  normalizeConfigJump,
  tickJump,
  type ConfigJump,
  type JumpDifficulty,
  type JumpHero,
  type StateJump,
} from '@games/kernel-jump';

export interface GameJumpOptions {
  difficulty?: JumpDifficulty;
  hero?: JumpHero;
}

export interface BootJumpConfig {
  brand: BrandConfig;
  game?: GameJumpOptions;
}

const DIFF_LABEL: Record<JumpDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const HERO_GLYPH: Record<JumpHero, string> = { fox: '🦊', penguin: '🐧', robot: '🤖' };
const HERO_LABEL: Record<JumpHero, string> = { fox: '小狐狸', penguin: '小企鹅', robot: '小机器人' };

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function bootJump({ brand, game }: BootJumpConfig): void {
  const cfg: ConfigJump = normalizeConfigJump(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `arcade-jump:best:${cfg.difficulty}:${cfg.hero}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  const reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const platformsEl = $('#platforms');
  const heroEl = $('#hero');
  const popEl = $('#pop');
  const tipEl = $('#tip');
  const chargeFill = $('#charge-fill');
  const chargeText = $('#charge-text');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const bestEl = $('#best');
  const jumpBtn = $<HTMLButtonElement>('#btn-jump');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateJump = createStateJump(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let lastChargePct = -1;
  let lastTip = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  heroEl.textContent = HERO_GLYPH[cfg.hero];

  function layoutMetrics(): { w: number; h: number; u: number; cam: number; top: number; plinth: number } {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    const u = w / 420;
    const cam = Math.max(0, state.playerX - 90);
    const top = Math.round(h * 0.62);
    const plinth = Math.max(16, Math.round(h * 0.17));
    return { w, h, u, cam, top, plinth };
  }

  function renderLayout(): void {
    const { w, u, cam, top, plinth } = layoutMetrics();
    platformsEl.innerHTML = '';
    state.platforms.forEach((p, i) => {
      const sx = (p.x - cam) * u;
      const sw = p.width * u;
      if (sx + sw < -30 || sx > w + 30) return;
      const el = document.createElement('div');
      el.className = `jump-platform${i === state.index ? ' is-current' : ''}${i === state.index + 1 ? ' is-next' : ''}`;
      el.dataset.index = String(i);
      el.style.left = `${sx}px`;
      el.style.top = `${top}px`;
      el.style.width = `${sw}px`;
      el.style.height = `${plinth}px`;
      el.innerHTML = '<span class="jump-platform__center" aria-hidden="true"></span>';
      platformsEl.appendChild(el);
    });
    const heroSize = clamp(w * 0.11, 30, 48);
    const hx = (state.playerX - cam) * u;
    heroEl.style.left = `${hx}px`;
    heroEl.style.top = `${top + 4}px`;
    heroEl.style.fontSize = `${heroSize}px`;
    heroEl.classList.toggle('is-charging', state.charging);
    heroEl.classList.toggle('is-over', state.status === 'over');
    heroEl.style.setProperty('--cam-nudge', `${state.charging ? Math.round(state.charge * 4) : 0}px`);
  }

  function updateChargeUI(): void {
    const pct = Math.round(state.charge * 100);
    if (pct !== lastChargePct) {
      lastChargePct = pct;
      chargeFill.style.width = `${pct}%`;
      setText(chargeText, `${pct}%`);
      chargeFill.classList.toggle('is-full', pct >= 100);
    }
    heroEl.classList.toggle('is-charging', state.charging);
    heroEl.style.setProperty('--cam-nudge', `${state.charging ? Math.round(state.charge * 4) : 0}px`);
    let tip: string;
    if (state.status === 'over') tip = '没站稳～点「再来一局」重新出发';
    else if (state.charging) tip = `蓄力 ${pct}% · 松开起跳`;
    else if (state.score === 0) tip = '按住蓄力，松开起跳';
    else tip = `下一块平台 · 连击 x${state.combo}`;
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    jumpBtn.classList.toggle('is-held', state.charging);
  }

  function updateStats(): void {
    setText(scoreEl, String(state.score));
    setText(comboEl, `x${state.combo}`);
    setText(bestEl, String(best));
  }

  function showPop(text: string): void {
    const { w, u, cam, top } = layoutMetrics();
    const hx = clamp((state.playerX - cam) * u, 34, w - 34);
    popEl.style.left = `${hx}px`;
    popEl.style.top = `${Math.max(18, top - 58)}px`;
    setText(popEl, text);
    popEl.classList.remove('is-show');
    void popEl.offsetWidth;
    popEl.classList.add('is-show');
  }

  function pressCharge(): void {
    if (state.status !== 'playing' || state.charging) return;
    sfx.unlock();
    const res = dispatchJump(state, { type: 'press' });
    if (res.events.length === 0 && res.state === state) return;
    state = res.state;
    sfx.play('open');
    updateChargeUI();
  }

  function releaseCharge(): void {
    if (state.status !== 'playing' || !state.charging) return;
    const res = dispatchJump(state, { type: 'release' });
    state = res.state;
    for (const ev of res.events) {
      if (ev.type === 'jump') {
        if (ev.landed) {
          const record = state.score > best;
          if (record) {
            best = state.score;
            store.save(bestSlot, best);
          }
          heroEl.classList.remove('is-leaping');
          if (!reducedMotion) {
            void heroEl.offsetWidth;
            heroEl.classList.add('is-leaping');
          }
          if (ev.perfect) {
            sfx.play('match', { semitone: Math.min(ev.combo, 6) * 2 });
            hapticCue(ev.combo >= 3 ? 'combo' : 'success');
            showPop(ev.combo >= 2 ? `完美 +${ev.scoreDelta} · 连击 x${ev.combo}` : `完美 +${ev.scoreDelta}`);
            if (ev.combo >= 2) pulseClass(comboEl, 'is-bumped');
          } else {
            sfx.play('place');
            hapticCue('tap');
            showPop(`+${ev.scoreDelta}`);
          }
          pulseClass(scoreEl, 'is-bumped');
          updateStats();
        } else {
          sfx.play('fail');
          hapticCue('fail');
          showPop('哎呀！');
          updateChargeUI();
          renderLayout();
          scheduleEnd();
          return;
        }
      }
    }
    updateChargeUI();
    updateStats();
    renderLayout();
  }

  function scheduleEnd(): void {
    const token = ++roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      const record = state.score > bestAtStart && state.score > 0;
      setText(modalTitle, '没站稳！');
      setText(
        modalText,
        `越过 ${state.index} 块平台 · 最高连击 x${state.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
      if (record) sfx.play('record', { delay: 0.2 });
    }, 480);
  }

  function newGame(): void {
    roundToken++;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    bestAtStart = best;
    state = createStateJump(newSeed(), cfg);
    lastChargePct = -1;
    lastTip = '';
    updateStats();
    updateChargeUI();
    renderLayout();
    chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${HERO_LABEL[cfg.hero]} · 按住蓄力起跳`, 1600);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status !== 'playing' || !state.charging) return;
        const next = tickJump(state, dtMs).state;
        if (next === state) return;
        state = next;
        updateChargeUI();
      },
      render: () => undefined,
      onError: (error) => console.error('[jump] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressCharge();
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());
  jumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressCharge();
  });
  window.addEventListener('pointerup', () => releaseCharge());
  window.addEventListener('pointercancel', () => releaseCharge());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (e.repeat) return;
      if (document.activeElement === jumpBtn || e.code === 'Space') {
        e.preventDefault();
        pressCharge();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      newGame();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (state.charging) {
        e.preventDefault();
        releaseCharge();
      }
    }
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  stageEl.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderLayout());
    ro.observe(stageEl);
  }
  window.addEventListener('resize', () => renderLayout());

  updateStats();
  updateChargeUI();
  renderLayout();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${HERO_LABEL[cfg.hero]} · 按住蓄力起跳`, 1800);
}