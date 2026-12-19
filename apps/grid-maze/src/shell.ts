import { gameFrameHtml } from '@games/ui';

export const SHELL_MAZE = gameFrameHtml(
  'gmaze',
  /* html */ `
  <section class="stats" aria-label="迷宫进度">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="st-time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="st-hints">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">—</span>
    </div>
  </section>

  <p id="status" class="go-status mz-status" role="status" aria-live="polite">滑动、方向键或 WASD 走向出口</p>

  <main class="mz-wrap">
    <div id="maze-board" class="mz-board" role="group" aria-label="迷宫棋盘"></div>
  </main>

  <div class="toolbar mz-toolbar">
    <div class="mz-pad" role="group" aria-label="方向控制">
      <button id="pad-up" class="mz-key mz-key--up" type="button" aria-label="向上移动">▲</button>
      <button id="pad-left" class="mz-key mz-key--left" type="button" aria-label="向左移动">◀</button>
      <button id="btn-hint" class="mz-key mz-key--hint" type="button" aria-label="提示最短路线，扣除 150 分"><span>提示</span><small>−150</small></button>
      <button id="pad-right" class="mz-key mz-key--right" type="button" aria-label="向右移动">▶</button>
      <button id="pad-down" class="mz-key mz-key--down" type="button" aria-label="向下移动">▼</button>
    </div>
  </div>`,
  { hint: '从左上角走到右下角绿色出口 · 在棋盘上滑动或使用方向键 / WASD · 提示标出最短路线并扣 150 分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">MAZE CLEAR</span>
    <h2 class="modal__title" id="modal-title">抵达出口！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">换一座迷宫</button>
    </div>
  </div>
</div>`;