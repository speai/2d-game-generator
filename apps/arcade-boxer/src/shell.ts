import { gameFrameHtml } from '@games/ui';

const PLAYER_SVG = /* html */ `
<svg class="box-fighter box-fighter--player" id="player" viewBox="0 0 150 150" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bx-p-body" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7dd3fc" />
      <stop offset="1" stop-color="#0284c7" />
    </linearGradient>
    <linearGradient id="bx-p-head" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#bae6fd" />
      <stop offset="1" stop-color="#0ea5e9" />
    </linearGradient>
  </defs>
  <ellipse cx="76" cy="142" rx="46" ry="6.5" fill="rgba(15,23,42,0.16)" />
  <rect x="47" y="108" width="20" height="30" rx="9" fill="#0369a1" stroke="#0c4a6e" stroke-width="3" />
  <rect x="83" y="108" width="20" height="30" rx="9" fill="#075985" stroke="#0c4a6e" stroke-width="3" />
  <rect x="36" y="126" width="36" height="12" rx="6" fill="#0c4a6e" />
  <rect x="80" y="126" width="36" height="12" rx="6" fill="#0c4a6e" />
  <rect x="38" y="62" width="72" height="58" rx="21" fill="url(#bx-p-body)" stroke="#0c4a6e" stroke-width="3.5" />
  <rect x="53" y="78" width="40" height="11" rx="5.5" fill="#e0f2fe" opacity="0.88" />
  <circle cx="100" cy="66" r="20" fill="#38bdf8" stroke="#0c4a6e" stroke-width="3.5" />
  <circle cx="100" cy="66" r="10.5" fill="#e0f2fe" opacity="0.55" />
  <circle cx="34" cy="88" r="15" fill="#0ea5e9" stroke="#0c4a6e" stroke-width="3.5" />
  <rect x="51" y="22" width="50" height="44" rx="16" fill="url(#bx-p-head)" stroke="#0c4a6e" stroke-width="3.5" />
  <rect x="62" y="35" width="40" height="17" rx="8.5" fill="#0f172a" />
  <circle cx="92" cy="43.5" r="5.2" fill="#7dd3fc" />
  <circle cx="76" cy="43.5" r="2.4" fill="#38bdf8" opacity="0.7" />
  <rect x="84" y="10" width="6" height="15" rx="3" fill="#0c4a6e" />
  <circle cx="87" cy="9" r="5.5" fill="#fde047" stroke="#0c4a6e" stroke-width="2" />
</svg>`;

const ENEMY_SVG = /* html */ `
<svg class="box-fighter box-fighter--enemy" id="enemy" viewBox="0 0 150 150" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bx-e-body" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fdba74" />
      <stop offset="1" stop-color="#ea580c" />
    </linearGradient>
    <linearGradient id="bx-e-head" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fed7aa" />
      <stop offset="1" stop-color="#f97316" />
    </linearGradient>
  </defs>
  <ellipse cx="74" cy="142" rx="48" ry="6.5" fill="rgba(15,23,42,0.16)" />
  <rect x="46" y="108" width="22" height="30" rx="9" fill="#9a3412" stroke="#431407" stroke-width="3" />
  <rect x="82" y="108" width="22" height="30" rx="9" fill="#7c2d12" stroke="#431407" stroke-width="3" />
  <rect x="34" y="126" width="38" height="12" rx="6" fill="#431407" />
  <rect x="78" y="126" width="38" height="12" rx="6" fill="#431407" />
  <path d="M38 64 L116 64 L122 112 Q122 122 112 122 L42 122 Q32 122 32 112 Z" fill="url(#bx-e-body)" stroke="#431407" stroke-width="3.5" />
  <path d="M62 62 L78 76 L94 62" fill="none" stroke="#fed7aa" stroke-width="4" stroke-linecap="round" opacity="0.85" />
  <rect x="54" y="86" width="46" height="10" rx="5" fill="#431407" opacity="0.55" />
  <circle cx="48" cy="64" r="21" fill="#fb923c" stroke="#431407" stroke-width="3.5" />
  <circle cx="48" cy="64" r="11" fill="#ffedd5" opacity="0.5" />
  <circle cx="118" cy="88" r="15" fill="#f97316" stroke="#431407" stroke-width="3.5" />
  <path d="M48 26 L38 6 L62 22 Z" fill="#b91c1c" stroke="#431407" stroke-width="3" stroke-linejoin="round" />
  <path d="M102 26 L112 6 L88 22 Z" fill="#b91c1c" stroke="#431407" stroke-width="3" stroke-linejoin="round" />
  <rect x="48" y="22" width="54" height="44" rx="14" fill="url(#bx-e-head)" stroke="#431407" stroke-width="3.5" />
  <path d="M56 36 L86 40 L82 52 L56 50 Z" fill="#1c1917" />
  <circle cx="64" cy="44" r="5.4" fill="#fde047" />
  <circle cx="78" cy="45.5" r="3.2" fill="#fb923c" />
  <path d="M60 58 L90 56" stroke="#431407" stroke-width="3.5" stroke-linecap="round" />
</svg>`;

const HEARTS = Array.from(
  { length: 3 },
  (_, i) => `<span class="box-heart" data-heart="${i}" aria-hidden="true">♥</span>`,
).join('');

export const SHELL_ARCADE_BOXER =
  gameFrameHtml(
    'box',
    /* html */ `
  <section class="stats stats--4" aria-label="反应拳击信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">命中率</span>
      <span class="stat__value" id="accuracy">0%</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="box-bar">
    <span class="box-tag" id="mode-tag">标准 · 30 秒快打</span>
    <p class="box-status" id="status" role="status" aria-live="polite">看准提示，在最佳时机按下动作</p>
    <span class="box-timer" id="timer">30s</span>
  </div>

  <main id="stage" class="box-wrap" aria-label="反应拳击游戏区">
    <div id="arena" class="box-arena">
      <div class="box-hud">
        <div class="box-hp">
          <span class="box-hp__name">铁甲拳手</span>
          <div class="box-hp__track" role="progressbar" aria-label="对手生命" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" id="hp-track">
            <span class="box-hp__fill" id="hp-fill"></span>
          </div>
          <span class="box-hp__num" id="hp-num">24</span>
        </div>
        <div class="box-hearts" id="hearts" aria-label="剩余 3 颗心">${HEARTS}</div>
      </div>

      <div class="box-fighters">
        ${PLAYER_SVG}
        <div class="box-cue" id="cue" aria-hidden="true">
          <span class="box-cue__arrow" id="cue-arrow">·</span>
          <span class="box-cue__text" id="cue-text">看招…</span>
          <span class="box-cue__timer" id="cue-timer"></span>
        </div>
        ${ENEMY_SVG}
      </div>
      <div class="box-floor" aria-hidden="true"></div>
      <div id="fx-layer" class="box-fx" aria-hidden="true"></div>
    </div>

    <div class="box-actions" role="group" aria-label="拳击动作">
      <button class="box-act box-act--left" type="button" data-action="dodge-left" aria-label="左闪，按键 A 或左方向键">
        <span class="box-act__top"><span class="box-act__arrow" aria-hidden="true">←</span><span class="box-act__label">左闪</span></span>
        <span class="box-act__keys" aria-hidden="true">A</span>
      </button>
      <button class="box-act box-act--punch" type="button" data-action="punch" aria-label="出拳，按键 J 或空格">
        <span class="box-act__top"><span class="box-act__arrow" aria-hidden="true">✦</span><span class="box-act__label">出拳</span></span>
        <span class="box-act__keys" aria-hidden="true">空格 / J</span>
      </button>
      <button class="box-act box-act--right" type="button" data-action="dodge-right" aria-label="右闪，按键 D 或右方向键">
        <span class="box-act__top"><span class="box-act__arrow" aria-hidden="true">→</span><span class="box-act__label">右闪</span></span>
        <span class="box-act__keys" aria-hidden="true">D</span>
      </button>
    </div>
    <p class="box-tip">看准提示与时机：越准伤害越高 · 按错或超时会掉一颗心 · 打空对手血量即刻 KO</p>
  </main>`,
    { hint: '← / A 左闪 · 空格 / J 出拳 · → / D 右闪 · R 重开' },
  ) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RESULT</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;