import { gameFrameHtml } from '@games/ui';

export const SHELL_PHYSICS_BALANCE =
  gameFrameHtml(
    'gbal',
    /* html */ `
  <section class="stats stats--4" aria-label="平衡滚球信息">
    <div class="stat">
      <span class="stat__label">星星</span>
      <span class="stat__value" id="gems">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">0.0s</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="gbal-stage-wrap">
    <div id="stage" class="gbal-stage" role="application" aria-label="平衡滚球画面，按住画面朝想去的方向拖动，或使用方向键控球">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="gbal-tip">按住画面朝想去的方向拖动 · 松手即停</div>
    </div>
  </main>`,
    { hint: '按住画面朝目标方向拖动，或使用方向键 / WASD 控球 · 躲开深坑，碰一下星星即可收集 · 滚进光环过关' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">过关成功！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局用时</span>
        <span class="stat__value" id="modal-time">0.0s</span>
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