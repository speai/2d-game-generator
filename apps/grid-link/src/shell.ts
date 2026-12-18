import { gameFrameHtml } from '@games/ui';

export const SHELL_LINK = gameFrameHtml(
  'glink',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">--:--</span>
    </div>
  </section>

  <p id="status" class="gl-status" role="status" aria-live="polite">点两个相同图案，路径最多拐两道弯</p>

  <main class="gl-wrap">
    <div id="board" class="linkboard" role="group" aria-label="连连看棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示</button>
    <button id="btn-shuffle" class="btn btn--ghost btn--sm" type="button">重排</button>
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日</button>
  </div>`,
  { hint: '选中两个相同图案 · 连线拐点不超过 2 个（可绕棋盘外圈） · 无解时自动重排' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LINK UP</span>
    <h2 class="modal__title" id="modal-title">全部消除！</h2>
    <p class="modal__text" id="modal-text">手起刀落，一副好牌。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳</span>
        <span class="stat__value" id="modal-best">--:--</span>
      </div>
    </div>
    <p id="modal-daily" class="daily-line" hidden></p>
    <div id="modal-days" class="daily-days" hidden></div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;