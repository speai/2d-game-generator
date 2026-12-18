import { gameFrameHtml } from '@games/ui';

export const SHELL_WATER = gameFrameHtml(
  'gwater',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">关卡</span>
      <span class="stat__value" id="level">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高关卡</span>
      <span class="stat__value" id="best">1</span>
    </div>
  </section>

  <main class="tubes-wrap">
    <div id="tubes" class="tubes" role="group" aria-label="试管区域"></div>
  </main>

  <div class="toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button" disabled>撤销</button>
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示一步</button>
  </div>`,
  { hint: '点一支试管选中，再点另一支倒水 · 只能倒同色或倒进空管' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">分好啦！</h2>
    <p class="modal__text" id="modal-text">所有颜色都回到了自己的试管。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本关步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高关卡</span>
        <span class="stat__value" id="modal-best">1</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-next" class="btn btn--primary btn--block" type="button">下一关</button>
      <button id="modal-replay" class="btn btn--ghost btn--block" type="button">重玩本关</button>
    </div>
  </div>
</div>`;