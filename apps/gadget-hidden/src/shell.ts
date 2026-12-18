import { gameFrameHtml } from '@games/ui';

export const SHELL_HIDDEN = gameFrameHtml(
  'ghidden',
  /* html */ `
  <section class="stats" aria-label="寻找进度">
    <div class="stat">
      <span class="stat__label">已找到</span>
      <span class="stat__value" id="found">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">失误</span>
      <span class="stat__value" id="misses">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
  </section>

  <main class="hidden-wrap">
    <div id="scene" class="hidden-scene" data-scene="desk" aria-label="寻找场景">
      <div class="hidden-deco" aria-hidden="true"></div>
      <div id="items" class="hidden-items"></div>
    </div>
    <ul id="checklist" class="hidden-list" aria-label="寻物清单"></ul>
  </main>

  <div class="toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示一件（+1 失误）</button>
  </div>`,
  { hint: '按下方清单在场景里找出物品 · 点错场景会记一次失误 · 提示会高亮一件但加一次失误' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL FOUND</span>
    <h2 class="modal__title" id="modal-title">全部找齐！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">下一局</button>
    </div>
  </div>
</div>`;