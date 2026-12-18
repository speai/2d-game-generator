import { gameFrameHtml } from '@games/ui';

export const SHELL_SLIDE = gameFrameHtml(
  'gslide',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">上限</span>
      <span class="stat__value" id="limit">—</span>
    </div>
    <div class="stat">
      <span class="stat__label">参考步数</span>
      <span class="stat__value" id="par">—</span>
    </div>
  </section>

  <main class="slide-wrap">
    <div id="board" class="sboard" role="application" aria-label="华容道棋盘，滑动或点击方块后使用方向键移动">
      <div id="exit" class="sexit" aria-hidden="true"><span>出口</span></div>
    </div>
  </main>

  <div class="toolbar sslide-controls">
    <div class="dpad" role="group" aria-label="移动选中方块">
      <button id="move-up" class="btn btn--ghost btn--icon" type="button" aria-label="向上移动">↑</button>
      <div class="dpad__row">
        <button id="move-left" class="btn btn--ghost btn--icon" type="button" aria-label="向左移动">←</button>
        <button id="move-down" class="btn btn--ghost btn--icon" type="button" aria-label="向下移动">↓</button>
        <button id="move-right" class="btn btn--ghost btn--icon" type="button" aria-label="向右移动">→</button>
      </div>
    </div>
    <div class="slide-btns">
      <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">撤销</button>
      <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重置</button>
    </div>
  </div>`,
  { hint: '点选方块后滑动或按方向键移动 · 把 2×2 主块移到下方出口' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">EXIT OPEN</span>
    <h2 class="modal__title" id="modal-title">主块出关！</h2>
    <p class="modal__text" id="modal-text">干得漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">步数上限</span>
        <span class="stat__value" id="modal-limit">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;