import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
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
  watchReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  dailyScope,
  dailySeed,
  dateKey,
  formatDayLabel,
  leaderboardSlot,
  markDailyDone,
  parseLeaderboard,
  parseStreak,
  recentDays,
  streakSlot,
  submitScore,
} from '@games/level';
import {
  GROUND_Y,
  PLAYER_X,
  WORLD_H,
  WORLD_W,
  kernelRunner,
  normalizeConfigRunner,
  playerRect,
  type ConfigRunner,
  type RunnerDensity,
  type RunnerObstacle,
  type RunnerSpeed,
  type StateRunner,
} from '@games/kernel-runner';

export type GameRunnerOptions = ConfigRunner;

export interface BootRunnerConfig {
  brand: BrandConfig;
  game?: GameRunnerOptions;
}

interface Palette {
  bg: string;
  bgGlow: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentInk: string;
  border: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  r: number;
}

interface Popup {
  x: number;
  y: number;
  life: number;
  text: string;
}

const SPEED_LABEL: Record<RunnerSpeed, string> = { easy: '轻松', normal: '标准', hard: '冲刺' };
const DENSITY_LABEL: Record<RunnerDensity, string> = { sparse: '稀疏', normal: '标准', dense: '密集' };
const GOLD = '#f6b23c';
const GOLD_LIGHT = '#fff2c2';
const GOLD_DARK = '#b97a14';

export function bootRunner({ brand, game }: BootRunnerConfig): void {
  const cfg = normalizeConfigRunner(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `runner:best:${cfg.speed}:${cfg.density}:${cfg.doubleJump ? '2j' : '1j'}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const scoreEl = $('#score');
  const distEl = $('#dist');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateRunner = kernelRunner.createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let dailyDay: string | null = null;
  let runId = '';
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;
  const dailySalt = `runner:${cfg.speed}:${cfg.density}:${cfg.doubleJump ? '2j' : '1j'}`;
  let palette: Palette;
  let reducedMotion = prefersReducedMotion();
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastDist = -1;
  let lastBest = -1;
  let activePointer: number | null = null;
  let downY = 0;
  let slideTriggered = false;
  let particles: Particle[] = [];
  let popups: Popup[] = [];
  let bestDirty = false;
  let lastBestSave = 0;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      bgGlow: get('--bg-glow', '#fff3dc'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f3eee4'),
      surface3: get('--surface-3', '#e7e0d3'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
      accentSoft: get('--accent-soft', 'rgba(245, 158, 11, 0.14)'),
      accentInk: get('--accent-ink', '#1b1405'),
      border: get('--border', 'rgba(0, 0, 0, 0.08)'),
    };
  }

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => {
        palette = readPalette();
        draw();
      },
    },
  });
  palette = readPalette();
  watchReducedMotion((reduced) => {
    reducedMotion = reduced;
    draw();
  });

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        const dpr = window.devicePixelRatio || 1;
        if (dpr !== lastDpr) {
          lastDpr = dpr;
          const rect = stageEl.getBoundingClientRect();
          view.resize(rect.width, rect.height, dpr);
          view.syncCanvas(canvas);
          publishProbe();
        }
        draw();
      },
      onError: (error) => console.error('[runner] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function spawnCoinFx(x: number, y: number): void {
    popups.push({ x, y: y - 10, life: 640, text: '+50' });
    if (reducedMotion) return;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 300 + Math.random() * 140,
        max: 440,
        color: GOLD,
        r: 1.8 + Math.random() * 1.8,
      });
    }
  }

  function stepSim(dtMs: number): void {
    if (dtMs > 0) {
      for (const p of particles) {
        p.life -= dtMs;
        p.x += p.vx * (dtMs / 1000);
        p.y += p.vy * (dtMs / 1000);
        p.vy += 280 * (dtMs / 1000);
      }
      particles = particles.filter((p) => p.life > 0);
      for (const p of popups) {
        p.life -= dtMs;
        p.y -= 34 * (dtMs / 1000);
      }
      popups = popups.filter((p) => p.life > 0);
    }
    if (state.status !== 'playing') return;
    const res = kernelRunner.tick!(state, dtMs);
    state = res.state;
    let dirty = false;
    for (const ev of res.events) {
      if (ev.type === 'coin') {
        sfx.play('gold');
        hapticCue('success');
        spawnCoinFx(ev.x, ev.y);
        dirty = true;
      } else if (ev.type === 'hit') {
        sfx.play('fail');
        hapticCue('fail');
        pulseClass(stageEl, 'is-shake');
      } else if (ev.type === 'lose') {
        handleEnd();
        dirty = true;
      }
    }
    if (state.score > best) {
      best = state.score;
      bestDirty = true;
      dirty = true;
    }
    if (bestDirty && performance.now() - lastBestSave > 500) {
      lastBestSave = performance.now();
      bestDirty = false;
      store.save(bestSlot, best);
    }
    if (dirty || state.score !== lastScore || state.distance !== lastDist) updateStats();
  }

  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日挑战，回到随机对局', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日挑战 · ${formatDayLabel(today)} · ${SPEED_LABEL[cfg.speed]}`, 1800);
  }

  function recordDailyRun(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('runner', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'desc');
    const out = submitScore(
      board,
      { id: runId || `r-${newSeed().toString(36)}`, score: Math.round(state.score), at: Date.now(), label: SPEED_LABEL[cfg.speed] },
      10,
    );
    store.save(boardSlot, out.board);

    const sSlot = streakSlot('runner');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('runner'), null));
    const list = recentDays(streak, day, 7);
    modalDays.innerHTML = list
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function handleEnd(): void {
    if (roundEnded) return;
    roundEnded = true;
    if (bestDirty) {
      bestDirty = false;
      store.save(bestSlot, best);
    }
    recordDailyRun();
    sfx.play('over');
    if (best > bestAtStart && state.score === best) sfx.play('record', { delay: 0.25 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'GAME OVER');
      setText(modalTitle, dailyResult ? '每日挑战结束' : '撞到障碍啦');
      setText(modalText, `跑了 ${Math.floor(state.distance / 10)} 米 · 金币 ${state.coins} 枚`);
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      if (dailyResult) {
        const rankText = dailyResult.rank ? `今日第 ${dailyResult.rank} 名` : '未进今日榜';
        setText(
          modalDaily,
          `${formatDayLabel(dailyResult.day)} 每日挑战 · ${rankText}${dailyResult.isBest ? ' · 今日最佳！' : ''} · 连续打卡 ${dailyResult.current} 天（最长 ${dailyResult.best} 天）`,
        );
        modalDaily.hidden = false;
        renderDailyDays(dailyResult.day);
      } else {
        modalDaily.hidden = true;
        modalDays.hidden = true;
      }
      dialog.open();
    }, 560);
  }

  // ---------- HUD ----------

  function updateStats(): void {
    if (state.score !== lastScore) {
      if (lastScore >= 0 && state.score > lastScore) pulseClass(scoreEl, 'is-bumped');
      lastScore = state.score;
      setText(scoreEl, String(state.score));
    }
    const meters = Math.floor(state.distance / 10);
    if (meters !== lastDist) {
      lastDist = meters;
      setText(distEl, `${meters}m`);
    }
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, String(best));
    }
  }

  // ---------- flow ----------

  function jump(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelRunner.dispatch(state, { type: 'jump' });
    const ev = res.events[0];
    if (!ev || ev.type !== 'jump') return;
    state = res.state;
    sfx.play('flap');
    if (ev.double) sfx.play('combo', { delay: 0.02 });
    hapticCue('tap');
    draw();
  }

  function slide(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelRunner.dispatch(state, { type: 'slide' });
    if (!res.events.some((e) => e.type === 'slide')) return;
    state = res.state;
    sfx.play('slide');
    hapticCue('tap');
    draw();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
    if (bestDirty) {
      bestDirty = false;
      store.save(bestSlot, best);
    }
    bestAtStart = best;
    activePointer = null;
    slideTriggered = false;
    particles = [];
    popups = [];
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, dailySalt) : newSeed();
    state = kernelRunner.createInitialState(seed, cfg);
    lastScore = -1;
    lastDist = -1;
    updateStats();
    draw();
    chrome.toast(
      `速度：${SPEED_LABEL[cfg.speed]} · 障碍：${DENSITY_LABEL[cfg.density]}${cfg.doubleJump ? ' · 二段跳开启' : ''}${dailyDay ? ' · 每日挑战' : ''}`,
      1800,
    );
  }

  // ---------- canvas drawing (logical world 360 × 600) ----------

  function roundRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function wrap(v: number, span: number): number {
    return ((v % span) + span) % span;
  }

  function drawCloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = palette.surface;
    c.beginPath();
    c.arc(x, y, 14 * s, 0, Math.PI * 2);
    c.arc(x + 15 * s, y - 6 * s, 17 * s, 0, Math.PI * 2);
    c.arc(x + 32 * s, y, 13 * s, 0, Math.PI * 2);
    c.rect(x - 2 * s, y, 36 * s, 13 * s);
    c.fill();
    c.restore();
  }

  function drawObstacle(c: CanvasRenderingContext2D, o: RunnerObstacle, now: number): void {
    if (o.kind === 'spike') {
      c.save();
      c.beginPath();
      c.moveTo(o.x, o.y + o.h);
      c.lineTo(o.x + o.w / 2, o.y);
      c.lineTo(o.x + o.w, o.y + o.h);
      c.closePath();
      c.fillStyle = palette.accentStrong;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      c.stroke();
      c.globalAlpha = 0.4;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(o.x + o.w / 2, o.y + 6);
      c.lineTo(o.x + o.w / 2 - 4, o.y + o.h - 6);
      c.stroke();
      c.restore();
    } else if (o.kind === 'block') {
      c.save();
      roundRectPath(c, o.x, o.y, o.w, o.h, 6);
      c.fillStyle = palette.surface3;
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = palette.accentStrong;
      c.stroke();
      c.globalAlpha = 0.5;
      c.lineWidth = 1.4;
      roundRectPath(c, o.x + 6, o.y + 6, o.w - 12, o.h - 12, 3);
      c.stroke();
      c.beginPath();
      c.moveTo(o.x + 8, o.y + o.h - 10);
      c.lineTo(o.x + o.w - 8, o.y + 10);
      c.stroke();
      c.restore();
    } else {
      const bob = reducedMotion ? 0 : Math.sin(now / 150 + o.id) * 2.4;
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2 + bob;
      c.save();
      // wing
      const flap = reducedMotion ? 0 : Math.sin(now / 70 + o.id) * 0.7;
      c.save();
      c.translate(cx - 4, cy - 2);
      c.rotate(-0.45 + flap);
      c.beginPath();
      c.ellipse(-7, 0, 12, 5.5, 0, 0, Math.PI * 2);
      c.fillStyle = palette.accent;
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      c.stroke();
      c.restore();
      // body
      c.beginPath();
      c.ellipse(cx, cy, 16, 11, 0, 0, Math.PI * 2);
      c.fillStyle = palette.accentStrong;
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = 'rgba(0, 0, 0, 0.26)';
      c.stroke();
      // beak
      c.beginPath();
      c.moveTo(cx + 14, cy - 1);
      c.lineTo(cx + 23, cy + 2);
      c.lineTo(cx + 14, cy + 5);
      c.closePath();
      c.fillStyle = GOLD;
      c.fill();
      // eye
      c.beginPath();
      c.arc(cx + 6, cy - 3.5, 3, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.beginPath();
      c.arc(cx + 7, cy - 3.5, 1.4, 0, Math.PI * 2);
      c.fillStyle = '#1b1405';
      c.fill();
      c.restore();
    }
  }

  function drawCoin(c: CanvasRenderingContext2D, x: number, y: number, seed: number, now: number): void {
    const scale = reducedMotion ? 1 : 1 + 0.07 * Math.sin(now / 160 + seed);
    const r = 10 * scale;
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = GOLD;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = GOLD_DARK;
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.62, 0, Math.PI * 2);
    c.lineWidth = 1.5;
    c.strokeStyle = GOLD_LIGHT;
    c.stroke();
    c.globalAlpha = 0.75;
    c.beginPath();
    c.arc(x - r * 0.32, y - r * 0.34, r * 0.2, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
  }

  function drawPlayer(c: CanvasRenderingContext2D, now: number): void {
    const rect = playerRect(state);
    const py = state.py;
    const sliding = state.slideMs > 0 && state.onGround;
    const airborne = !state.onGround;

    // ground shadow
    const lift = Math.max(0, Math.min(1, (GROUND_Y - py) / 140));
    c.save();
    c.globalAlpha = 0.2 * (1 - lift * 0.7);
    c.fillStyle = '#000000';
    c.beginPath();
    c.ellipse(PLAYER_X + 15, GROUND_Y + 4, 15 - lift * 4, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // double-jump ring
    if (airborne && state.jumps >= 2) {
      c.save();
      c.globalAlpha = 0.5;
      c.strokeStyle = palette.accent;
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, 27, now / 400, now / 400 + Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // scarf
    const wave = reducedMotion ? 0 : Math.sin(now / 90) * 4;
    const scarfY = rect.y + (sliding ? 9 : 13);
    c.save();
    c.strokeStyle = palette.accentStrong;
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(rect.x + 3, scarfY);
    c.quadraticCurveTo(rect.x - 9, scarfY + 2 + wave, rect.x - 18, scarfY + 6 - wave);
    c.stroke();
    c.globalAlpha = 0.55;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(rect.x + 3, scarfY + 4);
    c.quadraticCurveTo(rect.x - 7, scarfY + 8 - wave, rect.x - 14, scarfY + 12 + wave);
    c.stroke();
    c.restore();

    // speed lines while sliding
    if (sliding) {
      c.save();
      c.strokeStyle = palette.accentStrong;
      c.lineCap = 'round';
      c.globalAlpha = 0.55;
      for (let i = 0; i < 3; i++) {
        const ly = rect.y + 5 + i * 6;
        const len = 9 + (reducedMotion ? 0 : Math.sin(now / 60 + i) * 3);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(rect.x - 8 - i * 3, ly);
        c.lineTo(rect.x - 8 - i * 3 - len, ly);
        c.stroke();
      }
      c.restore();
    }

    // running feet
    if (state.onGround && !sliding) {
      const phase = state.distance * 0.07;
      c.save();
      c.fillStyle = palette.accentInk;
      c.globalAlpha = 0.85;
      const f1 = Math.sin(phase) * 6;
      const f2 = Math.sin(phase + Math.PI) * 6;
      roundRectPath(c, rect.x + 6 + f1, py - 3, 9, 5, 2.5);
      c.fill();
      roundRectPath(c, rect.x + rect.w - 15 + f2, py - 3, 9, 5, 2.5);
      c.fill();
      c.restore();
    }

    // body
    const grad = c.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
    grad.addColorStop(0, palette.accent);
    grad.addColorStop(1, palette.accentStrong);
    roundRectPath(c, rect.x, rect.y, rect.w, rect.h, sliding ? 11 : 14);
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    c.stroke();

    // visor
    const visorX = sliding ? rect.x + 13 : rect.x + 9;
    const visorY = sliding ? rect.y + 5 : rect.y + 8;
    const visorW = sliding ? 16 : 15;
    const visorH = sliding ? 8 : 10;
    roundRectPath(c, visorX, visorY, visorW, visorH, 4.5);
    c.fillStyle = 'rgba(15, 18, 28, 0.8)';
    c.fill();
    c.beginPath();
    c.arc(visorX + visorW - 4.5, visorY + visorH / 2, 2, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();

    // chest emblem
    c.save();
    c.globalAlpha = 0.35;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath();
    if (sliding) {
      c.moveTo(rect.x + 6, rect.y + rect.h / 2);
      c.lineTo(rect.x + 11, rect.y + rect.h / 2);
    } else {
      c.moveTo(rect.x + 14, rect.y + 24);
      c.lineTo(rect.x + 20, rect.y + 30);
      c.lineTo(rect.x + 14, rect.y + 36);
    }
    c.stroke();
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    // sky
    const sky = c.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, palette.bgGlow);
    sky.addColorStop(0.62, palette.bg);
    sky.addColorStop(1, palette.bg);
    c.fillStyle = sky;
    c.fillRect(0, 0, WORLD_W, GROUND_Y);

    // sun
    c.save();
    c.globalAlpha = 0.9;
    c.fillStyle = palette.accentSoft;
    c.beginPath();
    c.arc(288, 118, 54, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 0.5;
    c.fillStyle = palette.accent;
    c.beginPath();
    c.arc(288, 118, 30, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // clouds (slow parallax)
    const cloudShift = state.distance * 0.06 + now * 0.006;
    drawCloud(c, wrap(40 - cloudShift, WORLD_W + 140) - 70, 96, 1.05, 0.6);
    drawCloud(c, wrap(210 - cloudShift, WORLD_W + 140) - 70, 168, 0.8, 0.45);
    drawCloud(c, wrap(330 - cloudShift * 1.25, WORLD_W + 140) - 70, 64, 0.65, 0.4);

    // far hills
    c.save();
    c.fillStyle = palette.surface3;
    for (let i = 0; i < 4; i++) {
      const hx = wrap(i * 170 - state.distance * 0.12, 680) - 160;
      c.globalAlpha = 0.34;
      c.beginPath();
      c.arc(hx, GROUND_Y + 26, 120, Math.PI, 0);
      c.fill();
    }
    for (let i = 0; i < 5; i++) {
      const hx = wrap(i * 140 + 70 - state.distance * 0.24, 700) - 170;
      c.globalAlpha = 0.26;
      c.beginPath();
      c.arc(hx, GROUND_Y + 18, 74, Math.PI, 0);
      c.fill();
    }
    c.restore();

    // ground
    c.fillStyle = palette.surface2;
    c.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    c.fillStyle = palette.accentStrong;
    c.save();
    c.globalAlpha = 0.7;
    c.fillRect(0, GROUND_Y, WORLD_W, 3);
    c.restore();
    // moving ground dashes
    const scroll = wrap(state.distance, 52);
    c.save();
    c.strokeStyle = palette.surface3;
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    for (let x = -scroll; x < WORLD_W + 52; x += 52) {
      c.beginPath();
      c.moveTo(x, GROUND_Y + 20);
      c.lineTo(x + 22, GROUND_Y + 20);
      c.stroke();
    }
    c.globalAlpha = 0.7;
    c.lineWidth = 2.5;
    const scroll2 = wrap(state.distance * 1.35, 74);
    for (let x = -scroll2; x < WORLD_W + 74; x += 74) {
      c.beginPath();
      c.moveTo(x, GROUND_Y + 48);
      c.lineTo(x + 16, GROUND_Y + 48);
      c.stroke();
    }
    c.restore();

    // coins
    for (const coin of state.coinItems) drawCoin(c, coin.x, coin.y, coin.id, now);

    // obstacles
    for (const o of state.obstacles) drawObstacle(c, o, now);

    // player
    drawPlayer(c, now);

    // coin counter (in-canvas, top-right)
    c.save();
    c.beginPath();
    c.arc(292, 24, 9, 0, Math.PI * 2);
    c.fillStyle = GOLD;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = GOLD_DARK;
    c.stroke();
    c.font = '800 14px system-ui, -apple-system, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    c.strokeText(`×${state.coins}`, 306, 25);
    c.fillStyle = palette.text;
    c.fillText(`×${state.coins}`, 306, 25);
    c.restore();

    // particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // score popups
    for (const p of popups) {
      const a = Math.max(0, Math.min(1, p.life / 420));
      c.save();
      c.globalAlpha = a;
      c.font = '800 15px system-ui, -apple-system, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = GOLD_LIGHT;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    publishProbe();
    draw();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    if (activePointer !== null) return;
    activePointer = e.pointerId;
    downY = e.clientY;
    slideTriggered = false;
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
    jump();
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (activePointer !== e.pointerId || slideTriggered) return;
    if (e.clientY - downY > 26) {
      slideTriggered = true;
      slide();
    }
  });
  const releasePointer = (e: PointerEvent): void => {
    if (activePointer === e.pointerId) {
      activePointer = null;
      slideTriggered = false;
    }
  };
  stageEl.addEventListener('pointerup', releasePointer);
  stageEl.addEventListener('pointercancel', releasePointer);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.code === 'Space' || e.key === 'Enter' || k === 'ArrowUp' || k === 'w') {
      e.preventDefault();
      jump();
      return;
    }
    if (k === 'ArrowDown' || k === 's') {
      e.preventDefault();
      slide();
      return;
    }
    if (k === 'r') newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  // ---------- boot ----------

  view.observe(stageEl, onViewportChange);
  updateStats();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`速度：${SPEED_LABEL[cfg.speed]} · 障碍：${DENSITY_LABEL[cfg.density]}${cfg.doubleJump ? ' · 二段跳开启' : ''}`, 1800);
}