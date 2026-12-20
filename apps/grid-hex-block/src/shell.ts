import { gameFrameHtml } from '@games/ui';

export const SHELL_HEXBLOCK = gameFrameHtml(
  'ghb',
  /* html */ `
  <section class="stats stats--4" aria-label="六边形拼盘信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">消除线</span>
      <span class="stat__value" id="lines">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="chain">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="ghb-status" role="status" aria-live="polite">从下方选择一块拼块，再点按棋盘上的高亮锚点</p>

  <main id="stage" class="ghb-wrap" aria-label="六边形拼盘操作区">
    <div id="board" class="ghb-board">
      <svg id="hex-svg" class="ghb-svg" role="group" aria-label="六边形棋盘"></svg>
    </div>
    <div id="tray" class="ghb-tray" role="group" aria-label="待放拼块"></div>
    <div class="ghb-actions">
      <button id="btn-hint" class="btn btn--ghost ghb-action" type="button">提示</button>
      <button id="btn-reset" class="btn btn--ghost ghb-action" type="button">重来</button>
    </div>
    <p class="ghb-legend">填满任意一条完整轴向直线（三个方向、4 至 9 格）即可消除；连续落子消除叠加倍率，没有拼块可放时结束。</p>
  </main>`,
  { hint: '先点下方拼块，再点棋盘高亮锚点放置 · 填满任意完整轴向直线即消除 · 连续消除倍率叠加 · 无处可放结束 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BOARD FULL</span>
    <h2 class="modal__title" id="modal-title">拼盘结束！</h2>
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