import { gameFrameHtml } from '@games/ui';

export const SHELL_TOWER = gameFrameHtml(
  'gtower',
  /* html */ `
  <section class="stats stats--4" aria-label="平衡塔信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">层数</span>
      <span class="stat__value" id="height">0/10</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="平衡塔舞台，看准吊车位置点按或按空格落块，叠高并保持重心平衡">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">看准时机落块 · 稳住重心</div>
    </div>
  </main>`,
  { hint: '看准吊车滑块滑到塔顶正上方时点按屏幕或按空格落块 · 对得越准连击越高，重心偏出刻度就会倾倒' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TOWER TOPPLED</span>
    <h2 class="modal__title" id="modal-title">塔倒了！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再叠一座</button>
    </div>
  </div>
</div>`;