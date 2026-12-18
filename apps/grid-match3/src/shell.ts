import { gameFrameHtml } from '@games/ui';

export const SHELL_MATCH3 = gameFrameHtml(
  'gm3',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="m3-goal">
    <div class="m3-goal__bar" role="progressbar" id="goal-bar" aria-label="目标进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <span id="goal-fill" class="m3-goal__fill"></span>
    </div>
    <span id="goal-text" class="m3-goal__text">目标 1500</span>
  </div>

  <p id="status" class="m3-status" role="status" aria-live="polite">点选相邻两颗宝石交换</p>

  <main class="m3-wrap">
    <div id="board" class="matchboard" role="group" aria-label="三消棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日</button>
  </div>`,
  { hint: '点选相邻两颗宝石交换 · 三颗同色连线消除 · 连锁越高得分越多' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GOAL CLEAR</span>
    <h2 class="modal__title" id="modal-title">目标达成！</h2>
    <p class="modal__text" id="modal-text">三颗一线，连锁不断。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高</span>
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