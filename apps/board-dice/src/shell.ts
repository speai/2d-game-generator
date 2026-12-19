import { gameFrameHtml } from '@games/ui';

export const SHELL_DICE = gameFrameHtml(
  'gdice',
  /* html */ `
  <section class="stats" aria-label="快艇骰子进度">
    <div class="stat">
      <span class="stat__label">总分</span>
      <span class="stat__value" id="st-total">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">上区</span>
      <span class="stat__value" id="st-upper">0/63</span>
    </div>
    <div class="stat">
      <span class="stat__label">回合</span>
      <span class="stat__value" id="st-round">0/13</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">—</span>
    </div>
  </section>

  <p id="status" class="go-status dc-status" role="status" aria-live="polite">第 1/13 回合 · 点「掷骰子」开始</p>

  <main class="dc-stage">
    <section class="dc-dice-area" aria-label="骰子">
      <div id="dice" class="dc-dice" role="group" aria-label="五颗骰子，点按锁定或取消锁定"></div>
      <div class="dc-actions">
        <button id="btn-roll" class="btn btn--primary dc-roll" type="button">
          <span class="dc-roll__label">掷骰子</span>
          <span class="dc-roll__count" id="roll-left">还剩 3 次</span>
        </button>
      </div>
    </section>

    <section class="dc-card" aria-label="计分卡">
      <div id="scorecard" class="dc-scorecard"></div>
    </section>
  </main>`,
  { hint: '先掷骰，点骰子可锁定保留 · 掷完点计分卡一栏记分 · 上区（一点到六点）合计满 63 分奖 35 分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME COMPLETE</span>
    <h2 class="modal__title" id="modal-title">13 回合完成！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">上区</span>
        <span class="stat__value" id="modal-upper">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">奖励</span>
        <span class="stat__value" id="modal-bonus">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">总分</span>
        <span class="stat__value" id="modal-total">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;