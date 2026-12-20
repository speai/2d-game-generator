import { gameFrameHtml } from '@games/ui';

export const SHELL_COLUMNS = gameFrameHtml(
  'gcolumns',
  /* html */ `
  <section class="stats stats--4" aria-label="宝石方阵信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">消除</span>
      <span class="stat__value" id="lines">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">等级</span>
      <span class="stat__value" id="level">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="gc-status" role="status" aria-live="polite">左右移动 · 转色 · 落下</p>

  <main class="gc-wrap" aria-label="宝石方阵操作区">
    <div id="stage" class="gc-stage" role="application" aria-label="宝石方阵舞台，可左右滑动移动、点按中间转色、下滑落下">
      <canvas id="canvas"></canvas>
    </div>
    <div class="gc-pad" role="group" aria-label="宝石方阵操作按钮">
      <button id="btn-left" class="gc-key" type="button" aria-label="左移">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        <span>左移</span>
      </button>
      <button id="btn-cycle" class="gc-key" type="button" aria-label="转色">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-3.9L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.9 3.9L20 15"/><path d="M20 20v-5h-5"/></svg>
        <span>转色</span>
      </button>
      <button id="btn-right" class="gc-key" type="button" aria-label="右移">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
        <span>右移</span>
      </button>
      <button id="btn-drop" class="gc-key gc-key--primary" type="button" aria-label="快速落下">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v13"/><path d="M6 12l6 6 6-6"/><path d="M5 21h14"/></svg>
        <span>落下</span>
      </button>
    </div>
  </main>`,
  { hint: '左右移动 · 转色 · 落下 · 横竖 3 连消除，连锁下落倍率翻倍 · 键盘 ← → ↑ 空格' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BOARD FULL</span>
    <h2 class="modal__title" id="modal-title">方阵满了！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;