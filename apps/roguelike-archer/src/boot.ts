import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  $,
  setText,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  ARCHER_ENEMIES,
  ARCHER_HEIGHT,
  ARCHER_HEROES,
  ARCHER_UPGRADES,
  ARCHER_WEAPONS,
  ARCHER_WIDTH,
  archerPickupRadius,
  archerScore,
  createStateRoguelikeArcher,
  dispatchRoguelikeArcher,
  normalizeConfigRoguelikeArcher,
  roguelikeArcherSummary,
  stepRoguelikeArcher,
  type ActionRoguelikeArcher,
  type ArcherEnemyKind,
  type ArcherHeroId,
  type ArcherWeaponId,
  type ConfigRoguelikeArcher,
  type EventRoguelikeArcher,
  type StateRoguelikeArcher,
} from '@games/kernel-roguelike-archer';

export type GameRoguelikeArcherOptions = Partial<ConfigRoguelikeArcher>;

export interface BootRoguelikeArcherConfig {
  brand: BrandConfig;
  game?: GameRoguelikeArcherOptions;
}

interface BestRecord {
  score: number;
  kills: number;
  wave: number;
  won: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  r0: number;
  r1: number;
  color: string;
  lw: number;
}

interface HeroLook {
  bgA: string;
  bgB: string;
  glow: string;
  accent: string;
  body: string;
  ring: string;
  projectile: string;
  projectileGlow: string;
  canopyA: string;
  canopyB: string;
  grass: string;
}

const W = ARCHER_WIDTH;
const H = ARCHER_HEIGHT;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const HERO_IDS: readonly ArcherHeroId[] = ['ranger', 'ember', 'frost'];
const BEST_KEY = 'roguelike-archer:best';

const HERO_LOOK: Record<ArcherHeroId, HeroLook> = {
  ranger: {
    bgA: '#0d2a1b',
    bgB: '#06130d',
    glow: 'rgba(134, 239, 172, 0.17)',
    accent: '#86efac',
    body: '#16a34a',
    ring: '#dcfce7',
    projectile: '#d9f99d',
    projectileGlow: 'rgba(163, 230, 53, 0.35)',
    canopyA: '#052015',
    canopyB: '#0b3b26',
    grass: 'rgba(134, 239, 172, 0.22)',
  },
  ember: {
    bgA: '#26120b',
    bgB: '#100705',
    glow: 'rgba(251, 146, 60, 0.18)',
    accent: '#fb923c',
    body: '#ea580c',
    ring: '#ffedd5',
    projectile: '#fed7aa',
    projectileGlow: 'rgba(251, 146, 60, 0.38)',
    canopyA: '#1f0c07',
    canopyB: '#4a1d0c',
    grass: 'rgba(253, 186, 116, 0.2)',
  },
  frost: {
    bgA: '#0c2030',
    bgB: '#06121b',
    glow: 'rgba(125, 211, 252, 0.18)',
    accent: '#7dd3fc',
    body: '#0284c7',
    ring: '#e0f2fe',
    projectile: '#bae6fd',
    projectileGlow: 'rgba(125, 211, 252, 0.38)',
    canopyA: '#071c2b',
    canopyB: '#0f3a52',
    grass: 'rgba(186, 230, 253, 0.22)',
  },
};

const ENEMY_LOOK: Record<ArcherEnemyKind, { fill: string; stroke: string; glow: string }> = {
  slime: { fill: '#4d7c0f', stroke: '#bef264', glow: 'rgba(190, 242, 100, 0.4)' },
  bat: { fill: '#6d28d9', stroke: '#d8b4fe', glow: 'rgba(216, 180, 254, 0.4)' },
  golem: { fill: '#475569', stroke: '#cbd5e1', glow: 'rgba(203, 213, 225, 0.4)' },
  boss: { fill: '#9f1239', stroke: '#fda4af', glow: 'rgba(253, 164, 175, 0.5)' },
};

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  return { score: Math.round(o.score), kills: num(o.kills), wave: num(o.wave), won: !!o.won };
}

function rnd(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function bootRoguelikeArcher({ brand, game }: BootRoguelikeArcherConfig): void {
  let config: ConfigRoguelikeArcher = { ...(game ?? {}) };
  let state: StateRoguelikeArcher = createStateRoguelikeArcher(config, 1);
  let speedMult: 1 | 2 | 3 = 1;
  let isNewBest = false;
  let best: BestRecord | null = null;
  let lastOptionsKey = '';
  let bannerTimer: number | undefined;

  const ARCHER_UPGRADES_BY_ID: Record<string, { name: string }> = Object.fromEntries(ARCHER_UPGRADES.map((u) => [u.id, { name: u.name }]));
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const waveEl = $('#wave');
  const killsEl = $('#kills');
  const levelEl = $('#level');
  const scoreEl = $('#score');
  const hpFill = $('#hp-fill');
  const hpText = $('#hp-text');
  const xpFill = $('#xp-fill');
  const bannerEl = $('#wave-banner');
  const coachEl = $('#coach');
  const levelupEl = $<HTMLDivElement>('#levelup');
  const levelupSub = $('#levelup-sub');
  const levelupCards = $('#levelup-cards');
  const heroGlyphEl = $('#hero-glyph');
  const heroNameEl = $('#hero-name');
  const buildTextEl = $('#build-text');
  const btnSpeed = $<HTMLButtonElement>('#btn-speed');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const view = new VirtualStage({
    logicalWidth: W,
    logicalHeight: H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => {
        draw();
      },
      onBack: () => {
        if (dialog.isOpen) return false;
        newGame();
        return true;
      },
    },
  });

  // ---------- visual effects ----------

  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];
  let shakeMs = 0;
  let shakeMax = 240;
  let flashMs = 0;
  const bgCache = new Map<ArcherHeroId, HTMLCanvasElement>();
  let sfxThrottle: Record<string, number> = {};

  function throttledSfx(cue: string, gapMs: number): void {
    const now = performance.now();
    if ((sfxThrottle[cue] ?? 0) + gapMs > now) return;
    sfxThrottle[cue] = now;
    sfx.play(cue as never);
  }

  function addParticles(x: number, y: number, count: number, color: string, power: number): void {
    for (let i = 0; i < count; i += 1) {
      const ang = Math.random() * TAU;
      const sp = power * (0.4 + Math.random() * 0.85);
      const life = 320 + Math.random() * 280;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 18,
        life,
        max: life,
        size: 1.4 + Math.random() * 2.1,
        color,
        gravity: 170,
      });
    }
    if (particles.length > 220) particles.splice(0, particles.length - 220);
  }

  function addPop(x: number, y: number, text: string, color: string, size: number): void {
    popups.push({ x, y, text, color, life: 680, max: 680, size });
    if (popups.length > 28) popups.splice(0, popups.length - 28);
  }

  function addRing(x: number, y: number, r0: number, r1: number, color: string, ms: number, lw = 2): void {
    rings.push({ x, y, life: ms, max: ms, r0, r1, color, lw });
    if (rings.length > 18) rings.splice(0, rings.length - 18);
  }

  function updateFx(dtMs: number): void {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]!;
      p.life -= dtMs;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * (dtMs / 1000);
      p.x += p.vx * (dtMs / 1000);
      p.y += p.vy * (dtMs / 1000);
      p.vx *= 0.985;
    }
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i]!;
      p.life -= dtMs;
      if (p.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      p.y -= 30 * (dtMs / 1000);
    }
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i]!;
      r.life -= dtMs;
      if (r.life <= 0) rings.splice(i, 1);
    }
    shakeMs = Math.max(0, shakeMs - dtMs);
    flashMs = Math.max(0, flashMs - dtMs);
  }

  // ---------- hud & dataset ----------

  let lastHud = '';
  let lastHpW = -1;
  let lastXpW = -1;

  function setTextIf(el: Element, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }

  function upgradeStacks(): number {
    return Object.values(state.upgrades).reduce((sum, n) => sum + n, 0);
  }

  function publishDataset(): void {
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.hero = state.hero;
    stageEl.dataset.weapon = state.weapon;
    stageEl.dataset.speed = String(speedMult);
    stageEl.dataset.wave = String(state.wave);
    stageEl.dataset.waveTotal = String(state.waveTotal);
    stageEl.dataset.waveSpawned = String(state.waveSpawned);
    stageEl.dataset.wavesCleared = String(state.wavesCleared);
    stageEl.dataset.kills = String(state.kills);
    stageEl.dataset.level = String(state.level.level);
    stageEl.dataset.xp = String(state.level.xp);
    stageEl.dataset.xpToNext = String(state.level.xpToNext);
    stageEl.dataset.hp = String(Math.ceil(state.player.hp));
    stageEl.dataset.maxHp = String(state.player.maxHp);
    stageEl.dataset.score = String(archerScore(state));
    stageEl.dataset.time = String(Math.round(state.timeMs));
    stageEl.dataset.boss = state.bossDefeated ? '1' : state.enemies.some((e) => e.kind === 'boss') ? '1' : '0';
    stageEl.dataset.enemies = String(state.enemies.length);
    stageEl.dataset.projectiles = String(state.projectiles.length);
    stageEl.dataset.gemCount = String(state.gems.length);
    stageEl.dataset.gems = state.gems.map((g) => `${g.x.toFixed(1)},${g.y.toFixed(1)},${g.xp}`).join(';');
    stageEl.dataset.foes = state.enemies
      .map((e) => `${e.id},${e.kind},${e.x.toFixed(1)},${e.y.toFixed(1)},${e.hp.toFixed(0)},${e.radius}`)
      .join(';');
    stageEl.dataset.player = `${state.player.x.toFixed(1)},${state.player.y.toFixed(1)}`;
    stageEl.dataset.upgrades = Object.keys(state.upgrades).join(',');
    stageEl.dataset.options = state.options.map((o) => o.id).join(',');
    stageEl.dataset.pending = String(state.pendingLevels);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function updateHud(): void {
    const hero = ARCHER_HEROES[state.hero];
    const weapon = ARCHER_WEAPONS[state.weapon];
    setTextIf(waveEl, state.wave >= 4 ? 'BOSS' : `${state.wave}/4`);
    setTextIf(killsEl, String(state.kills));
    setTextIf(levelEl, `Lv.${state.level.level}`);
    setTextIf(scoreEl, String(archerScore(state)));
    setTextIf(heroGlyphEl, hero.glyph);
    setTextIf(heroNameEl, hero.name);
    const stacks = upgradeStacks();
    setTextIf(buildTextEl, stacks > 0 ? `${weapon.name} · 强化 ${stacks}` : weapon.name);

    const hpRatio = Math.max(0, Math.min(1, state.player.hp / Math.max(1, state.player.maxHp)));
    const hpW = Math.round(hpRatio * 1000) / 10;
    if (hpW !== lastHpW) {
      lastHpW = hpW;
      hpFill.style.width = `${hpW}%`;
      hpFill.parentElement?.classList.toggle('is-low', hpRatio < 0.3);
    }
    setTextIf(hpText, `${Math.max(0, Math.ceil(state.player.hp))}/${state.player.maxHp}`);
    const xpRatio = Math.max(0, Math.min(1, state.level.xp / Math.max(1, state.level.xpToNext)));
    const xpW = Math.round(xpRatio * 1000) / 10;
    if (xpW !== lastXpW) {
      lastXpW = xpW;
      xpFill.style.width = `${xpW}%`;
    }

    setTextIf(btnSpeed, `${speedMult}×`);
    btnSpeed.setAttribute('aria-label', `游戏速度 ${speedMult} 倍`);

    const coachHidden = state.phase !== 'playing' || state.timeMs > 4200 || dialog.isOpen;
    const coachKey = `${state.phase}|${coachHidden}`;
    if (lastHud !== coachKey) {
      lastHud = coachKey;
      coachEl.classList.toggle('is-hidden', coachHidden);
    }
    publishDataset();
  }

  function updateOverlay(): void {
    const show = state.phase === 'levelup' && state.options.length > 0;
    if (!show) {
      if (!levelupEl.hidden) levelupEl.hidden = true;
      lastOptionsKey = '';
      return;
    }
    const key = `${state.options.map((o) => o.id).join(',')}|${state.level.level}|${state.pendingLevels}`;
    if (!levelupEl.hidden && key === lastOptionsKey) return;
    lastOptionsKey = key;
    setText(levelupSub, state.pendingLevels > 1 ? `Lv.${state.level.level} · 连升 ×${state.pendingLevels}` : `Lv.${state.level.level}`);
    levelupCards.innerHTML = state.options
      .map((o) => {
        const have = state.upgrades[o.id] ?? 0;
        return `<button type="button" class="gra-up" data-upgrade-id="${o.id}" data-stacks="${have}"><span class="gra-up__glyph" aria-hidden="true">${o.glyph}</span><span class="gra-up__body"><span class="gra-up__name">${o.name}</span><span class="gra-up__desc">${o.desc}</span><span class="gra-up__lv">${have > 0 ? `已持有 Lv.${have} / 上限 ${o.maxStacks}` : `上限 ${o.maxStacks} 层`}</span></span></button>`;
      })
      .join('');
    levelupEl.hidden = false;
  }

  function showBanner(title: string, sub: string): void {
    bannerEl.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    bannerEl.classList.add('is-show');
    if (bannerTimer !== undefined) window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => {
      bannerEl.classList.remove('is-show');
      bannerTimer = undefined;
    }, 1500);
  }

  // ---------- events ----------

  function bestSlotFor(hero: ArcherHeroId, weapon: ArcherWeaponId): string {
    return `${BEST_KEY}:${hero}:${weapon}`;
  }

  function commitBest(): void {
    const summary = roguelikeArcherSummary(state);
    if (!best || summary.score > best.score) {
      best = { score: summary.score, kills: summary.kills, wave: summary.wave, won: summary.won };
      store.save(bestSlotFor(state.hero, state.weapon), best);
      isNewBest = true;
    }
  }

  function endRun(won: boolean): void {
    commitBest();
    const summary = roguelikeArcherSummary(state);
    const hero = ARCHER_HEROES[state.hero];
    const weapon = ARCHER_WEAPONS[state.weapon];
    releaseInputDispatch();
    setText(modalEyebrow, `${isNewBest ? 'NEW BEST · ' : ''}${won ? 'VICTORY' : 'DEFEATED'}`);
    setText(modalTitle, won ? '森林守卫倒下了！' : state.wave >= 4 ? '倒在了森林守卫面前' : `倒在第 ${state.wave} 波`);
    const upg = Object.entries(state.upgrades)
      .map(([id, n]) => `${ARCHER_UPGRADES_BY_ID[id]?.name ?? id} ×${n}`)
      .join('、');
    setText(
      modalText,
      `${hero.name} · ${weapon.name}｜击杀 ${summary.kills} · 波次 ${state.wave >= 4 ? 'BOSS' : `${state.wave}/4`} · Lv.${summary.level} · 用时 ${(summary.timeMs / 1000).toFixed(1)} 秒${upg ? `｜强化：${upg}` : ''}`,
    );
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? String(best.score) : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '换个英雄');
    if (isNewBest) {
      sfx.play('record');
      hapticCue('record');
    } else if (won) {
      sfx.play('win');
      hapticCue('success');
    } else {
      sfx.play('fail');
      hapticCue('fail');
    }
    if (!dialog.isOpen) dialog.open();
  }

  function handleEvents(events: readonly EventRoguelikeArcher[]): void {
    for (const ev of events) {
      if (ev.type === 'shot') {
        throttledSfx('push', 110);
      } else if (ev.type === 'hit') {
        const look = HERO_LOOK[state.hero];
        addParticles(ev.x, ev.y, ev.killed ? 0 : 2, look.accent, 70);
        addPop(ev.x + (Math.random() * 12 - 6), ev.y - 10, `-${Math.max(1, Math.round(ev.damage))}`, '#fff7ed', 10);
        if (state.weapon === 'burst') addRing(ev.x, ev.y, 4, 26, look.projectile, 220, 2);
        throttledSfx('hit', 90);
      } else if (ev.type === 'kill') {
        const look = ENEMY_LOOK[ev.kind];
        addParticles(ev.x, ev.y, ev.kind === 'boss' ? 34 : 10, look.stroke, ev.kind === 'boss' ? 190 : 120);
        addRing(ev.x, ev.y, 6, ev.kind === 'boss' ? 60 : 26, look.stroke, 320, ev.kind === 'boss' ? 3 : 2);
        addPop(ev.x, ev.y - 14, `+${ev.xp} XP`, '#fde047', ev.kind === 'boss' ? 15 : 10);
        throttledSfx('bump', 100);
      } else if (ev.type === 'gem') {
        throttledSfx('gold', 110);
      } else if (ev.type === 'levelup') {
        sfx.play('combo');
        hapticCue('tap');
      } else if (ev.type === 'upgrade') {
        sfx.play('select');
      } else if (ev.type === 'player-hit') {
        shakeMs = 240;
        shakeMax = 240;
        flashMs = 280;
        addParticles(state.player.x, state.player.y, 9, '#fb7185', 120);
        addPop(state.player.x, state.player.y - 18, `-${Math.round(ev.damage)}`, '#fb7185', 13);
        sfx.play('warn');
        hapticCue('fail');
      } else if (ev.type === 'wave') {
        sfx.play('open');
        if (ev.boss) showBanner('森林守卫', '最终 BOSS 出现');
        else if (ev.wave === 2) showBanner('第 2 波', '岩傀混编来袭');
        else showBanner(`第 ${ev.wave} 波`, '墨团与夜蝠来袭');
      } else if (ev.type === 'wave-clear') {
        sfx.play('success');
        showBanner(`第 ${ev.wave} 波完成`, '稍作喘息，准备迎战');
      } else if (ev.type === 'won') {
        endRun(true);
      } else if (ev.type === 'lost') {
        endRun(false);
      }
    }
  }

  // ---------- canvas drawing ----------

  function buildBackground(heroId: ArcherHeroId): HTMLCanvasElement {
    const cached = bgCache.get(heroId);
    if (cached) return cached;
    const look = HERO_LOOK[heroId];
    const bg = document.createElement('canvas');
    bg.width = W * 2;
    bg.height = H * 2;
    const b = bg.getContext('2d');
    if (!b) return bg;
    b.scale(2, 2);

    const grad = b.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, look.bgA);
    grad.addColorStop(1, look.bgB);
    b.fillStyle = grad;
    b.fillRect(0, 0, W, H);

    // moonlit clearing
    const clear = b.createRadialGradient(W / 2, H / 2 - 10, 24, W / 2, H / 2, 270);
    clear.addColorStop(0, look.glow);
    clear.addColorStop(0.62, 'rgba(0,0,0,0)');
    clear.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = clear;
    b.fillRect(0, 0, W, H);

    // soft dirt path ring in the center
    b.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    b.lineWidth = 26;
    b.beginPath();
    b.ellipse(W / 2, H / 2 + 8, 104, 172, 0, 0, TAU);
    b.stroke();

    // grass tufts & pebbles deterministic
    for (let i = 0; i < 88; i += 1) {
      const x = rnd(i * 3.17 + 1) * W;
      const y = rnd(i * 7.91 + 4) * H;
      const kind = rnd(i * 11.3 + 2);
      if (kind < 0.6) {
        b.strokeStyle = look.grass;
        b.lineWidth = 1.2;
        b.beginPath();
        b.moveTo(x, y);
        b.lineTo(x - 2.2, y - 4.2);
        b.moveTo(x, y);
        b.lineTo(x + 0.4, y - 5);
        b.moveTo(x, y);
        b.lineTo(x + 2.6, y - 3.6);
        b.stroke();
      } else if (kind < 0.8) {
        b.fillStyle = 'rgba(148, 163, 184, 0.22)';
        b.beginPath();
        b.ellipse(x, y, 2.4 + rnd(i) * 2, 1.5 + rnd(i + 5) * 1.4, 0, 0, TAU);
        b.fill();
      } else {
        const colors = ['#f9a8d4', '#fde68a', '#e0f2fe', '#fca5a5'];
        b.fillStyle = colors[i % colors.length]!;
        b.globalAlpha = 0.55;
        b.beginPath();
        b.arc(x, y, 1.6, 0, TAU);
        b.fill();
        b.globalAlpha = 1;
      }
    }

    // mushroom clusters
    for (let i = 0; i < 7; i += 1) {
      const x = 26 + rnd(i * 5.7 + 9) * (W - 52);
      const y = 42 + rnd(i * 9.1 + 3) * (H - 84);
      if (Math.hypot(x - W / 2, y - H / 2) < 112) continue;
      b.fillStyle = 'rgba(15, 23, 42, 0.55)';
      b.beginPath();
      b.ellipse(x, y + 4.5, 4.4, 1.7, 0, 0, TAU);
      b.fill();
      b.fillStyle = '#fca5a5';
      b.beginPath();
      b.arc(x, y, 3.6, Math.PI, TAU);
      b.fill();
      b.fillStyle = '#f8fafc';
      b.fillRect(x - 0.9, y, 1.8, 4);
    }

    // canopy frame: lush tree crowns along edges
    const spots: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 46; i += 1) {
      const side = i % 4;
      const t = rnd(i * 4.3 + 7);
      let x = 0;
      let y = 0;
      if (side === 0) {
        x = t * W;
        y = -6 + rnd(i * 2.1) * 20;
      } else if (side === 1) {
        x = t * W;
        y = H + 6 - rnd(i * 2.9) * 24;
      } else if (side === 2) {
        x = -8 + rnd(i * 1.7) * 26;
        y = t * H;
      } else {
        x = W + 8 - rnd(i * 3.3) * 26;
        y = t * H;
      }
      spots.push([x, y, 22 + rnd(i * 6.1) * 20, rnd(i * 8.3)]);
    }
    for (const [x, y, r, v] of spots) {
      b.fillStyle = v > 0.5 ? look.canopyA : look.canopyB;
      b.globalAlpha = 0.92;
      b.beginPath();
      b.arc(x, y, r, 0, TAU);
      b.fill();
      b.globalAlpha = 0.5;
      b.fillStyle = v > 0.72 ? look.accent : look.canopyB;
      b.beginPath();
      b.arc(x - r * 0.22, y - r * 0.24, r * 0.42, 0, TAU);
      b.fill();
      b.globalAlpha = 1;
    }

    // tiny firefly specks baked in (additional animated ones drawn live)
    for (let i = 0; i < 26; i += 1) {
      const x = rnd(i * 13.7 + 4) * W;
      const y = rnd(i * 17.3 + 8) * H;
      b.fillStyle = i % 3 === 0 ? 'rgba(253, 230, 138, 0.55)' : 'rgba(224, 242, 254, 0.4)';
      b.beginPath();
      b.arc(x, y, 0.9 + rnd(i) * 0.8, 0, TAU);
      b.fill();
    }

    // vignette
    const vig = b.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 330);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.5)');
    b.fillStyle = vig;
    b.fillRect(0, 0, W, H);

    bgCache.set(heroId, bg);
    return bg;
  }

  function drawPlayerSprite(c: CanvasRenderingContext2D, p: StateRoguelikeArcher['player']): void {
    const look = HERO_LOOK[state.hero];
    const hero = ARCHER_HEROES[state.hero];
    const t = performance.now();
    const bob = Math.sin(t * 0.007) * 1.2;
    const y = p.y + bob;

    // pickup radius hint
    c.save();
    c.setLineDash([4, 7]);
    c.lineWidth = 1;
    c.strokeStyle = state.hero === 'frost' ? 'rgba(125, 211, 252, 0.22)' : state.hero === 'ember' ? 'rgba(251, 146, 60, 0.22)' : 'rgba(134, 239, 172, 0.22)';
    c.beginPath();
    c.arc(p.x, p.y, archerPickupRadius(state), 0, TAU);
    c.stroke();
    c.restore();

    // nearest enemy direction for the bow
    let nx = 0;
    let ny = -1;
    let bestD = Infinity;
    for (const e of state.enemies) {
      const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
      if (d < bestD) {
        bestD = d;
        const len = Math.sqrt(d) || 1;
        nx = (e.x - p.x) / len;
        ny = (e.y - p.y) / len;
      }
    }
    const ang = Math.atan2(ny, nx);

    // shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.ellipse(p.x, p.y + 13, 10, 4, 0, 0, TAU);
    c.fill();

    // aura ring
    const pulse = 1 + Math.sin(t * 0.009) * 0.08;
    c.strokeStyle = look.ring;
    c.globalAlpha = 0.28;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(p.x, y, 17 * pulse, 0, TAU);
    c.stroke();
    c.globalAlpha = 1;

    // bow arc facing nearest enemy
    c.save();
    c.translate(p.x, y);
    c.rotate(ang);
    c.strokeStyle = look.projectile;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(5, 0, 15, -0.62, 0.62);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.65)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(5 + Math.cos(-0.62) * 15, Math.sin(-0.62) * 15);
    c.lineTo(1, 0);
    c.lineTo(5 + Math.cos(0.62) * 15, Math.sin(0.62) * 15);
    c.stroke();
    c.restore();

    // invulnerability flicker
    const invuln = p.invulnMs > 0;
    c.save();
    if (invuln) c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.05);

    const body = c.createRadialGradient(p.x - 4, y - 5, 2, p.x, y, 13);
    body.addColorStop(0, look.ring);
    body.addColorStop(0.35, look.accent);
    body.addColorStop(1, look.body);
    c.fillStyle = body;
    c.beginPath();
    c.arc(p.x, y, 12, 0, TAU);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.8;
    c.stroke();

    c.fillStyle = '#ffffff';
    c.font = `800 12px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(hero.glyph, p.x, y + 0.8);
    c.restore();
  }

  function drawGems(c: CanvasRenderingContext2D, t: number): void {
    for (const g of state.gems) {
      const big = g.xp >= 15;
      const s = (big ? 6.4 : 4.2) * (0.88 + 0.14 * Math.sin(t * 0.011 + g.x * 0.09));
      c.save();
      c.translate(g.x, g.y);
      c.rotate(Math.PI / 4);
      c.fillStyle = big ? 'rgba(253, 224, 71, 0.28)' : 'rgba(56, 189, 248, 0.28)';
      c.fillRect(-s * 1.5, -s * 1.5, s * 3, s * 3);
      c.fillStyle = big ? '#fde047' : '#38bdf8';
      c.fillRect(-s, -s, s * 2, s * 2);
      c.fillStyle = 'rgba(255, 255, 255, 0.85)';
      c.fillRect(-s * 0.45, -s * 0.45, s * 0.9, s * 0.9);
      c.restore();
    }
  }

  function drawEnemies(c: CanvasRenderingContext2D, t: number): void {
    for (const e of state.enemies) {
      const def = ARCHER_ENEMIES[e.kind];
      const look = ENEMY_LOOK[e.kind];
      const r = e.radius;
      const bob = Math.sin(t * 0.006 + e.id * 1.7) * (e.kind === 'bat' ? 1.2 : 1.6);
      const y = e.y + bob;

      // ground shadow
      c.fillStyle = 'rgba(0,0,0,0.32)';
      c.beginPath();
      c.ellipse(e.x, e.y + r * 0.86, r * 0.86, r * 0.34, 0, 0, TAU);
      c.fill();

      if (e.kind === 'boss') {
        const pr = r + 7 + Math.sin(t * 0.005) * 2.4;
        c.strokeStyle = look.glow;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(e.x, y, pr, 0, TAU);
        c.stroke();
        c.strokeStyle = 'rgba(253, 164, 175, 0.32)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(e.x, y, pr + 7, 0, TAU);
        c.stroke();
      }

      if (e.kind === 'bat') {
        const flap = Math.sin(t * 0.022 + e.id) * 0.55;
        c.fillStyle = look.fill;
        c.beginPath();
        c.moveTo(e.x - r * 0.7, y);
        c.lineTo(e.x - r * 2.1, y - 7 - flap * 6);
        c.lineTo(e.x - r * 1.4, y + 5 + flap * 2);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(e.x + r * 0.7, y);
        c.lineTo(e.x + r * 2.1, y - 7 - flap * 6);
        c.lineTo(e.x + r * 1.4, y + 5 + flap * 2);
        c.closePath();
        c.fill();
      }

      const body = c.createRadialGradient(e.x - r * 0.3, y - r * 0.35, r * 0.2, e.x, y, r * 1.05);
      body.addColorStop(0, look.stroke);
      body.addColorStop(0.45, look.fill);
      body.addColorStop(1, look.fill);
      c.fillStyle = body;
      c.beginPath();
      c.arc(e.x, y, r, 0, TAU);
      c.fill();
      c.strokeStyle = look.stroke;
      c.lineWidth = e.kind === 'boss' ? 3 : 1.8;
      c.stroke();

      if (e.kind === 'slime') {
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.beginPath();
        c.ellipse(e.x - r * 0.3, y - r * 0.42, r * 0.32, r * 0.18, -0.4, 0, TAU);
        c.fill();
      }

      if (e.slowMs > 0) {
        c.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(e.x, y, r + 3.5, 0, TAU);
        c.stroke();
      }

      if (e.hitFlashMs > 0) {
        c.fillStyle = `rgba(255,255,255,${Math.min(0.75, (e.hitFlashMs / 120) * 0.75)})`;
        c.beginPath();
        c.arc(e.x, y, r, 0, TAU);
        c.fill();
      }

      c.fillStyle = '#ffffff';
      c.font = `800 ${Math.max(10, Math.round(r * 1.02))}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(def.glyph, e.x, y + 0.8);

      if (e.hp < e.maxHp || e.kind === 'golem' || e.kind === 'boss') {
        const bw = Math.max(18, r * 2.2);
        const bx = e.x - bw / 2;
        const by = y - r - 9;
        c.fillStyle = 'rgba(15, 23, 42, 0.72)';
        c.fillRect(bx, by, bw, 4);
        c.fillStyle = e.kind === 'boss' ? '#fb7185' : '#f87171';
        c.fillRect(bx, by, bw * Math.max(0, Math.min(1, e.hp / e.maxHp)), 4);
        c.strokeStyle = 'rgba(255,255,255,0.28)';
        c.lineWidth = 0.8;
        c.strokeRect(bx + 0.4, by + 0.4, bw - 0.8, 3.2);
      }
    }
  }

  function drawProjectiles(c: CanvasRenderingContext2D): void {
    const look = HERO_LOOK[state.hero];
    const tail = state.weapon === 'longbow' ? 20 : state.weapon === 'burst' ? 8 : 12;
    c.lineCap = 'round';
    for (const pr of state.projectiles) {
      const len = Math.hypot(pr.vx, pr.vy);
      if (len < 1) continue;
      const ux = pr.vx / len;
      const uy = pr.vy / len;
      const x1 = pr.x - ux * tail;
      const y1 = pr.y - uy * tail;

      c.globalAlpha = 0.32;
      c.strokeStyle = look.projectileGlow;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(pr.x, pr.y);
      c.stroke();

      c.globalAlpha = 1;
      c.strokeStyle = look.projectile;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(pr.x, pr.y);
      c.stroke();

      if (state.weapon === 'burst') {
        c.fillStyle = look.accent;
        c.beginPath();
        c.arc(pr.x, pr.y, 3.6, 0, TAU);
        c.fill();
      } else {
        const tx = pr.x + ux * 5;
        const ty = pr.y + uy * 5;
        c.fillStyle = look.projectile;
        c.beginPath();
        c.moveTo(tx, ty);
        c.lineTo(pr.x - ux * 2 - uy * 3.4, pr.y - uy * 2 + ux * 3.4);
        c.lineTo(pr.x - ux * 2 + uy * 3.4, pr.y - uy * 2 - ux * 3.4);
        c.closePath();
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  function drawFx(c: CanvasRenderingContext2D): void {
    for (const r of rings) {
      const k = 1 - r.life / r.max;
      const rad = r.r0 + (r.r1 - r.r0) * k;
      c.globalAlpha = Math.max(0, r.life / r.max);
      c.strokeStyle = r.color;
      c.lineWidth = r.lw * (1 - k * 0.5);
      c.beginPath();
      c.arc(r.x, r.y, rad, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of particles) {
      const k = p.life / p.max;
      c.globalAlpha = Math.max(0, k);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const p of popups) {
      const k = p.life / p.max;
      c.globalAlpha = Math.min(1, k * 1.6);
      c.font = `800 ${p.size}px ${FONT}`;
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(2, 6, 23, 0.72)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
    }
    c.globalAlpha = 1;
  }

  function drawFireflies(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < 10; i += 1) {
      const bx = 20 + rnd(i * 5.3 + 2) * (W - 40);
      const by = 30 + rnd(i * 8.7 + 6) * (H - 60);
      const x = bx + Math.sin(t * 0.0007 + i * 1.3) * 14;
      const y = by + Math.cos(t * 0.0009 + i * 2.1) * 10;
      const a = 0.3 + 0.3 * Math.sin(t * 0.003 + i * 0.9);
      c.fillStyle = `rgba(253, 230, 138, ${Math.max(0.05, a)})`;
      c.beginPath();
      c.arc(x, y, 1.5, 0, TAU);
      c.fill();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    if (!c) return;
    const t = performance.now();
    c.save();
    c.clearRect(0, 0, W, H);

    if (shakeMs > 0) {
      const k = shakeMs / Math.max(1, shakeMax);
      c.translate(Math.sin(t * 0.09) * 4 * k, Math.cos(t * 0.13) * 3 * k);
    }

    const bg = buildBackground(state.hero);
    c.drawImage(bg, 0, 0, W, H);
    drawFireflies(c, t);

    if (state.phase !== 'lost') {
      drawPlayerSprite(c, state.player);
      drawGems(c, t);
      drawEnemies(c, t);
      drawProjectiles(c);
    }
    drawFx(c);

    if (flashMs > 0) {
      c.fillStyle = `rgba(244, 63, 94, ${(flashMs / 280) * 0.24})`;
      c.fillRect(-12, -12, W + 24, H + 24);
    }
    c.restore();
  }

  // ---------- input ----------

  const keys = new Set<string>();
  let pointerId: number | null = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let ptrX = 0;
  let ptrY = 0;
  let lastMoveKey = '';

  function mapKey(key: string): string | null {
    const k = key.toLowerCase();
    if (k === 'w' || k === 'arrowup') return 'up';
    if (k === 's' || k === 'arrowdown') return 'down';
    if (k === 'a' || k === 'arrowleft') return 'left';
    if (k === 'd' || k === 'arrowright') return 'right';
    return null;
  }

  function computeInput(): { dx: number; dy: number } {
    let dx = 0;
    let dy = 0;
    if (keys.has('right')) dx += 1;
    if (keys.has('left')) dx -= 1;
    if (keys.has('down')) dy += 1;
    if (keys.has('up')) dy -= 1;
    dx += ptrX;
    dy += ptrY;
    return { dx, dy };
  }

  function pushMove(): void {
    if (state.phase !== 'playing') return;
    const { dx, dy } = computeInput();
    const len = Math.hypot(dx, dy);
    const nx = len > 0.001 ? dx / len : 0;
    const ny = len > 0.001 ? dy / len : 0;
    const key = `${nx.toFixed(2)},${ny.toFixed(2)}`;
    if (key === lastMoveKey) return;
    lastMoveKey = key;
    const res = dispatchRoguelikeArcher(state, { type: 'move', dx: nx, dy: ny } as ActionRoguelikeArcher);
    state = res.state;
  }

  function clearInputState(): void {
    keys.clear();
    pointerId = null;
    ptrX = 0;
    ptrY = 0;
    lastMoveKey = '';
  }

  function releaseInputDispatch(): void {
    clearInputState();
    const res = dispatchRoguelikeArcher(state, { type: 'move', dx: 0, dy: 0 });
    state = res.state;
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (dialog.isOpen) return;
    const mapped = mapKey(e.key);
    if (!mapped) return;
    if (state.phase === 'playing' && (e.key.startsWith('Arrow') || e.key === ' ')) e.preventDefault();
    if (state.phase !== 'playing') return;
    keys.add(mapped);
    pushMove();
  });

  window.addEventListener('keyup', (e) => {
    const mapped = mapKey(e.key);
    if (!mapped) return;
    keys.delete(mapped);
    pushMove();
  });

  window.addEventListener('blur', () => {
    clearInputState();
    if (state.phase === 'playing') pushMove();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state.phase !== 'playing' || dialog.isOpen) return;
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    ptrX = 0;
    ptrY = 0;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    e.preventDefault();
  });

  window.addEventListener('pointermove', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    const dx = (e.clientX - pointerStartX) / 34;
    const dy = (e.clientY - pointerStartY) / 34;
    const mag = Math.hypot(dx, dy);
    if (mag < 0.2) {
      ptrX = 0;
      ptrY = 0;
    } else {
      const clamped = Math.min(1, mag);
      ptrX = (dx / mag) * clamped;
      ptrY = (dy / mag) * clamped;
    }
    pushMove();
  });

  function releasePointer(e?: PointerEvent): void {
    if (pointerId === null) return;
    if (e && e.pointerId !== pointerId) return;
    const id = pointerId;
    pointerId = null;
    ptrX = 0;
    ptrY = 0;
    try {
      if (e) canvas.releasePointerCapture(id);
    } catch {
      /* ignore */
    }
    pushMove();
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);

  // ---------- events wiring ----------

  levelupCards.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-upgrade-id]');
    if (!btn || state.phase !== 'levelup' || dialog.isOpen) return;
    sfx.unlock();
    const id = btn.dataset.upgradeId!;
    const res = dispatchRoguelikeArcher(state, { type: 'pick', upgradeId: id });
    state = res.state;
    lastOptionsKey = '';
    handleEvents(res.events);
    updateOverlay();
    updateHud();
    lastMoveKey = '';
    pushMove();
    draw();
  });

  btnSpeed.addEventListener('click', () => {
    sfx.unlock();
    speedMult = speedMult === 1 ? 2 : speedMult === 2 ? 3 : 1;
    sfx.play('click');
    updateHud();
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    const idx = HERO_IDS.indexOf(state.hero);
    newGame({ hero: HERO_IDS[(idx + 1) % HERO_IDS.length]! });
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- flow ----------

  function newGame(override?: Partial<ConfigRoguelikeArcher>): void {
    config = { ...config, ...(override ?? {}) };
    const resolved = normalizeConfigRoguelikeArcher(config);
    const seed = (newSeed() >>> 0) || 1;
    state = createStateRoguelikeArcher(resolved, seed);
    best = sanitizeBest(store.load<unknown>(bestSlotFor(resolved.hero, resolved.weapon), null));
    isNewBest = false;
    speedMult = 1;
    clearInputState();
    particles.length = 0;
    popups.length = 0;
    rings.length = 0;
    shakeMs = 0;
    flashMs = 0;
    sfxThrottle = {};
    lastOptionsKey = '';
    lastHud = '';
    lastHpW = -1;
    lastXpW = -1;
    levelupEl.hidden = true;
    bannerEl.classList.remove('is-show');
    if (bannerTimer !== undefined) {
      window.clearTimeout(bannerTimer);
      bannerTimer = undefined;
    }
    dialog.close();
    const hero = ARCHER_HEROES[state.hero];
    const weapon = ARCHER_WEAPONS[state.weapon];
    chrome.toast(`${hero.name} · ${weapon.name} — ${hero.tagline}`, 2200);
    updateOverlay();
    updateHud();
    draw();
  }

  function stepSim(dtMs: number): void {
    updateFx(dtMs);
    if (state.phase !== 'playing' || dialog.isOpen) return;
    const simDt = Math.min(50, dtMs * speedMult);
    if (simDt <= 0) return;
    const res = stepRoguelikeArcher(state, simDt);
    state = res.state;
    if (res.events.length > 0) handleEvents(res.events);
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    stageEl.dataset.vstage = JSON.stringify(view.probe());
    draw();
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        updateHud();
        updateOverlay();
        draw();
      },
      onError: (error) => console.error('[roguelike-archer] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  stageEl.dataset.vstage = JSON.stringify(view.probe());
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}