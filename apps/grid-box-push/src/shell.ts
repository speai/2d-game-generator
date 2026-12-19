import { gameFrameHtml } from '@games/ui';

export const SHELL_BOXPUSH = gameFrameHtml(
  'gsoko',
  /* html */ `
  <section class="stats" aria-label="关卡信息">
    <div class="stat">
      <span class="stat__label">关卡</span>
      <span class="stat__value" id="level">1 / 6</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳步数</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="sk-wrap">
    <div id="board" class="skboard" role="group" aria-label="推箱入位棋盘"></div>
  </main>

  <div class="toolbar sk-tools">
    <button id="btn-prev" class="btn btn--ghost btn--sm" type="button">上一关</button>
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">撤销</button>
  </div>

  <div class="dpad sk-dpad" role="group" aria-label="方向键">
    <button class="dpad__btn" type="button" data-dir="up" aria-label="上">▲</button>
    <button class="dpad__btn" type="button" data-dir="left" aria-label="左">◀</button>
    <button class="dpad__btn" type="button" data-dir="down" aria-label="下">▼</button>
    <button class="dpad__btn" type="button" data-dir="right" aria-label="右">▶</button>
  </div>`,
  { hint: '滑动棋盘或方向键移动 · 只能推不能拉 · 把箱子推到点上' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">过关！</h2>
    <p class="modal__text" id="modal-text">箱子都归位了。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本关步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳步数</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-next" class="btn btn--primary btn--block" type="button">下一关</button>
      <button id="modal-replay" class="btn btn--ghost btn--block" type="button">重玩本关</button>
    </div>
  </div>
</div>`;