import { gameFrameHtml } from '@games/ui';

export const SHELL_LASER = gameFrameHtml(
  'glaser',
  /* html */ `
  <section class="stats" aria-label="激光反射进度">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="st-hints">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">镜子</span>
      <span class="stat__value" id="st-mirrors">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">—</span>
    </div>
  </section>

  <p id="status" class="go-status gl-status" role="status" aria-live="polite">转动镜子，让光束从光源射中目标</p>

  <main class="gl-wrap">
    <div id="board" class="gl-board" role="group" aria-label="激光反射棋盘"></div>
  </main>

  <div class="toolbar gl-toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示</button>
    <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重置</button>
    <button id="btn-new" class="btn btn--ghost btn--sm" type="button">换一题</button>
  </div>`,
  { hint: '点按镜子在 / 与 \\ 之间翻转，让红色光束沿着镜子拐弯并命中金色目标 · 提示会直接摆正一面镜子但扣分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BEAM LOCKED</span>
    <h2 class="modal__title" id="modal-title">光束命中目标！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">提示</span>
        <span class="stat__value" id="modal-hints">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">换一题</button>
    </div>
  </div>
</div>`;