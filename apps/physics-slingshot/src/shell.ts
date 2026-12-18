import { gameFrameHtml } from '@games/ui';

export const SHELL_SLINGSHOT = gameFrameHtml(
  'gsling',
  /* html */ `
  <section class="stats stats--4" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">弹药</span>
      <span class="stat__value" id="ammo">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="弹弓抛射游戏画面，按住向后拖动瞄准，松手发射">
      <canvas id="canvas"></canvas>
      <div id="start-tip" class="start-tip">按住向左下方拉 · 松手发射</div>
    </div>
  </main>`,
  { hint: '按住画面往后拉蓄力 · 虚线预测抛物线 · 松手发射' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SLINGSHOT CLEAR</span>
    <h2 class="modal__title" id="modal-title">目标清空！</h2>
    <p class="modal__text" id="modal-text">干得漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;