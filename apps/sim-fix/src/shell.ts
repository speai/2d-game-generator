import { gameFrameHtml } from '@games/ui';

export const SHELL_FIX = gameFrameHtml(
  'gfix',
  /* html */ `
  <section class="stats stats--4" aria-label="修补小屋信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="fx-status" role="status" aria-live="polite">先选一件工具，再按住要修补的位置</p>

  <main id="stage" class="fx-wrap" aria-label="修补小屋操作区">
    <div id="scene" class="fx-scene">
      <div id="scene-art" class="fx-art" aria-hidden="true"></div>
      <div id="spots" class="fx-spots" role="group" aria-label="待修补位置"></div>
    </div>
    <div id="tools" class="fx-tools" role="group" aria-label="工具台"></div>
  </main>`,
  { hint: '先选工具，再按住对应位置修好它 · 用错工具 -15 分 / -2 秒 · 松手会中断进度 · 连续修好有加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL FIXED</span>
    <h2 class="modal__title" id="modal-title">全部修好！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再修一间</button>
    </div>
  </div>
</div>`;