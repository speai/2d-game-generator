/**
 * DOM shell used by the generator runtime bundle (single-file export / preview).
 * Mirrors the body markup of index.html. Keep ids/classes in sync with index.html —
 * boot.ts queries them.
 */
export const SHELL_WHACK = /* html */ `
<div id="app" class="g-app whack">
  <header class="topbar">
    <div class="brand">
      <span class="brand__title" data-brand="name"></span>
      <span class="brand__sub" data-brand="tagline"></span>
    </div>
    <div class="actions">
      <button id="btn-sound" class="icon-btn" type="button" aria-label="音效开关" title="音效">
        <svg id="ico-sound-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4z" />
          <path d="M16.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19 6a8.5 8.5 0 0 1 0 12" />
        </svg>
        <svg id="ico-sound-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" hidden>
          <path d="M4 9v6h4l5 4V5L8 9H4z" />
          <path d="M17 9l5 6M22 9l-5 6" />
        </svg>
      </button>
      <button id="btn-theme" class="icon-btn" type="button" aria-label="切换皮肤" title="切换皮肤">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </svg>
      </button>
      <button id="btn-fullscreen" class="icon-btn" type="button" aria-label="进入全屏" title="进入全屏" aria-pressed="false" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
      </button>
      <button id="btn-restart" class="icon-btn" type="button" aria-label="重新开始" title="重新开始">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
        </svg>
      </button>
    </div>
  </header>

  <section class="stats" aria-label="分数">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">×0</span>
    </div>
  </section>

  <div class="timer">
    <div class="timebar" role="progressbar" aria-label="剩余时间" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
      <i id="time-fill"></i>
    </div>
    <span class="timer__text" id="time">30.0s</span>
  </div>

  <main class="whack-board-wrap">
    <div id="board" class="whack-board" role="group" aria-label="打地鼠棋盘"></div>
  </main>

  <footer class="hint">敲地鼠 +10 · 金色地鼠 +30 · 别碰炸弹 · 连击越高加分越多</footer>
</div>

<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">TIME UP</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
    <p class="modal__text" id="modal-summary">这一局敲得怎么样？</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高连击</span>
        <span class="stat__value" id="modal-combo">×0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>

<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;