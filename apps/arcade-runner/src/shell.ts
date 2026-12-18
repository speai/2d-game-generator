import { gameFrameHtml } from '@games/ui';

export const SHELL_RUNNER = gameFrameHtml(
  'grun',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">距离</span>
      <span class="stat__value" id="dist">0m</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="2D 跑酷游戏画面，轻点或按空格起跳，下滑或按向下键滑铲">
      <canvas id="canvas"></canvas>
    </div>
  </main>

  <div class="toolbar">
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日</button>
  </div>`,
  { hint: '轻点 / 空格起跳（空中再点二段跳）· 下滑 / ↓ 滑铲 · 收集金币加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">撞到障碍啦</h2>
    <p class="modal__text" id="modal-text">再来一局？</p>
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
    <p id="modal-daily" class="daily-line" hidden></p>
    <div id="modal-days" class="daily-days" hidden></div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;