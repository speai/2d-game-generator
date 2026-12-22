import { gameFrameHtml } from '@games/ui';

const CLAW_SVG = /* html */ `
<svg viewBox="0 0 64 74" aria-hidden="true" focusable="false">
  <rect x="30" y="0" width="4" height="18" rx="2" fill="#64748b" />
  <rect x="20" y="15" width="24" height="14" rx="6" fill="#94a3b8" stroke="#334155" stroke-width="2.4" />
  <circle cx="32" cy="26" r="4.5" fill="#f8fafc" stroke="#334155" stroke-width="2" />
  <g class="clw-prong clw-prong--l">
    <path d="M23 28 Q12 42 17 66 L22 64 Q19 44 29 32 Z" fill="#cbd5e1" stroke="#334155" stroke-width="2.2" stroke-linejoin="round" />
  </g>
  <g class="clw-prong clw-prong--r">
    <path d="M41 28 Q52 42 47 66 L42 64 Q45 44 35 32 Z" fill="#cbd5e1" stroke="#334155" stroke-width="2.2" stroke-linejoin="round" />
  </g>
  <path d="M32 31 L32 54" stroke="#64748b" stroke-width="2.4" stroke-linecap="round" />
  <circle cx="32" cy="56" r="4" fill="#e2e8f0" stroke="#334155" stroke-width="2" />
</svg>`;

export const SHELL_ARCADE_CLAW =
  gameFrameHtml(
    'clw',
    /* html */ `
  <section class="stats stats--4" aria-label="抓娃娃机信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">已抓</span>
      <span class="stat__value" id="caught">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">机会</span>
      <span class="stat__value" id="tries">6/6</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="clw-bar">
    <span class="clw-tag" id="mode-tag">糖果乐园 · 标准爪</span>
    <p class="clw-status" id="status" role="status" aria-live="polite">对准娃娃时按下落爪</p>
    <span class="clw-dexcount" id="dex-count">图鉴 0/4</span>
  </div>

  <main id="stage" class="clw-wrap" aria-label="抓娃娃机游戏区">
    <div id="cabinet" class="clw-cabinet clw-cabinet--candy">
      <div class="clw-marquee">
        <span class="clw-marquee__name" id="machine-name">糖果乐园</span>
        <span class="clw-marquee__lights" aria-hidden="true"></span>
        <span class="clw-marquee__sub" id="machine-sub">软萌四宝</span>
      </div>
      <div id="glass" class="clw-glass" role="application" aria-label="抓娃娃机橱窗">
        <div class="clw-rail" aria-hidden="true"></div>
        <div id="beam" class="clw-beam" aria-hidden="true"></div>
        <div id="toys" class="clw-toys" aria-hidden="true"></div>
        <div id="claw" class="clw-claw" aria-hidden="true">${CLAW_SVG}</div>
        <div id="fx-layer" class="clw-fx" aria-hidden="true"></div>
      </div>
    </div>

    <div id="dex" class="clw-dex" aria-label="毛绒图鉴">
      <div id="dex-items" class="clw-dex__items"></div>
    </div>

    <button id="drop-btn" class="clw-drop" type="button" aria-label="落爪，按键空格或下方向键">
      <span class="clw-drop__icon" aria-hidden="true">▼</span>
      <span class="clw-drop__label">落爪！</span>
      <span class="clw-drop__hint" aria-hidden="true">空格 / ↓</span>
    </button>
    <p class="clw-tip">爪子左右摆动，对准娃娃时落爪：越近判定越准 · 一局 6 次机会 · 共 4 只图鉴</p>
  </main>`,
    { hint: '空格 / ↓ 落爪 · 看准爪子对准娃娃 · R 重开' },
  ) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RESULT</span>
    <h2 class="modal__title" id="modal-title">本局结束</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再抓一局</button>
    </div>
  </div>
</div>`;