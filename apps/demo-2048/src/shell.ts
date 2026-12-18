/**
 * DOM shell used by the generator runtime bundle (single-file export / preview).
 * Mirrors the body markup of index.html. Keep the ids and classes in sync with
 * index.html — `boot.ts` queries them; a mismatch would break the exported game.
 */
export const SHELL_2048 = /* html */ `
<div id="app" class="g-app">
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
    <button id="btn-undo" class="btn btn--ghost" type="button" disabled>撤销</button>
  </section>

  <main class="board-wrap">
    <div id="stage" class="stage" aria-label="数字合并棋盘"></div>
  </main>

  <footer class="hint">滑动棋盘移动方块</footer>
</div>

<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">无处可走了</h2>
    <p class="modal__text">棋盘已经填满，没有能合并的方块了。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-undo" class="btn btn--ghost btn--block" type="button">撤销一步</button>
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>

<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;