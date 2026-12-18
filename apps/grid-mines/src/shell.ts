import { gameFrameHtml } from '@games/ui';

export const SHELL_MINES = gameFrameHtml(
  'gmines',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">剩余雷数</span>
      <span class="stat__value" id="left">10</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="mines-wrap">
    <div id="board" class="mboard" role="group" aria-label="扫雷棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-flag" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">标旗 关</button>
  </div>`,
  { hint: '点开格子 · 长按或右键标旗 · 标旗模式下点格子插旗' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FIELD CLEAR</span>
    <h2 class="modal__title" id="modal-title">扫雷成功！</h2>
    <p class="modal__text" id="modal-text">干得漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳用时</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;