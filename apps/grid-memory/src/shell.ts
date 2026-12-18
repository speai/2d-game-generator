import { gameFrameHtml } from '@games/ui';

export const SHELL_MEMORY = gameFrameHtml(
  'gmemory',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳步数</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="memory-wrap">
    <div id="cards" class="memory-board" role="group" aria-label="翻牌区域"></div>
  </main>`,
  { hint: '每次翻两张 · 相同即配对 · 全部配完通关' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">ALL MATCHED</span>
    <h2 class="modal__title" id="modal-title">全部配对成功！</h2>
    <p class="modal__text" id="modal-text">记忆力不错。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳步数</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;