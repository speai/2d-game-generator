import { gameFrameHtml } from '@games/ui';

const PLAYER_FISH_SVG = /* html */ `
<svg class="grw-fish__art" viewBox="0 0 64 36" aria-hidden="true">
  <path d="M7 18 L1 4 L18 13 Z" fill="var(--fin)"/>
  <path d="M7 18 L1 32 L18 23 Z" fill="var(--fin)"/>
  <path d="M30 6 Q40 -1 50 6 Z" fill="var(--fin)"/>
  <ellipse cx="34" cy="18" rx="27" ry="13" fill="var(--body)"/>
  <path d="M21 14 Q30 18 21 23" fill="none" stroke="var(--stripe)" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M33 13 Q42 18 33 24" fill="none" stroke="var(--stripe)" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="48" cy="15" r="3.6" fill="#ffffff"/>
  <circle cx="49" cy="15" r="1.9" fill="#0f172a"/>
  <circle cx="49.7" cy="14.2" r="0.7" fill="#ffffff"/>
</svg>`;

export const SHELL_ARCADE_GROW = gameFrameHtml(
  'grw',
  /* html */ `
  <section class="stats stats--4" aria-label="大鱼吃小鱼信息">
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">60</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">体型</span>
      <span class="stat__value" id="size">Lv.1</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="grw-bar">
    <span id="lives" class="grw-lives" aria-label="生命 3">♥♥♥</span>
    <p id="status" class="grw-status" role="status" aria-live="polite">把小鱼带向更小的鱼，别碰大鱼</p>
    <span id="combo" class="grw-combo">连击 ×1</span>
  </div>

  <main id="stage" class="grw-wrap" aria-label="大鱼吃小鱼游戏区">
    <div id="arena" class="grw-arena" role="application" aria-label="海底竞技场">
      <div class="grw-rays" aria-hidden="true"></div>
      <div class="grw-bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="grw-seabed" aria-hidden="true"></div>
      <div id="fish-layer" class="grw-layer" aria-hidden="true"></div>
      <div id="fx-layer" class="grw-layer grw-layer--fx" aria-hidden="true"></div>
      <div id="player" class="grw-fish grw-fish--player" aria-hidden="true">${PLAYER_FISH_SVG}</div>
      <span id="mode-tag" class="grw-tag">60 秒 · 标准</span>
    </div>
  </main>

  <p class="grw-legend">追着更小的鱼吃 · 2 秒内连吃倍率更高（最高 ×3）· 别碰更大的鱼</p>`,
  { hint: '鼠标、拖动或方向键操控 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TIME UP</span>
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