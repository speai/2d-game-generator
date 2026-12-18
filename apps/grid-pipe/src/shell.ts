import { gameFrameHtml } from '@games/ui';

export const SHELL_PIPE = gameFrameHtml(
  'gpipe',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label" id="time-label">用时</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最少步数</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="pipe-wrap">
    <div id="board" class="pboard" role="group" aria-label="接水管棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">起点在左上角</button>
  </div>`,
  { hint: '点管件顺时针旋转 · 把水从左上角送到右下角' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">WATER FLOW</span>
    <h2 class="modal__title" id="modal-title">接通了！</h2>
    <p class="modal__text" id="modal-text">水流到了终点。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label" id="modal-time-label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;