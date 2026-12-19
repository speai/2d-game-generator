import { gameFrameHtml } from '@games/ui';

export const SHELL_POOL = gameFrameHtml(
  'gpool',
  /* html */ `
  <section class="stats stats--4" aria-label="台球信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">进球</span>
      <span class="stat__value" id="potted">0/6</span>
    </div>
    <div class="stat">
      <span class="stat__label">杆数</span>
      <span class="stat__value" id="shots">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="台球桌，按住画面往白球后方拖动并松开击球">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住白球后方往回拖，松手击球</div>
    </div>
  </main>`,
  { hint: '按住白球反方向拖拽蓄力，虚线会预演碰球与库边反弹 · 松手击球 · 白球落袋扣 5 分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TABLE CLEARED</span>
    <h2 class="modal__title" id="modal-title">清台成功！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;