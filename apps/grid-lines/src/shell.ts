import { gameFrameHtml } from '@games/ui';

export const SHELL_LINES = gameFrameHtml(
  'glines',
  /* html */ `
  <section class="stats stats--4" aria-label="连线方块信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连线</span>
      <span class="stat__value" id="lines">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="chain">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="gl-status" role="status" aria-live="polite">落子成五连即可消除 · 连击加倍</p>

  <main id="stage" class="gl-wrap" aria-label="连线方块操作区">
    <div id="board" class="gl-board" role="group" aria-label="连线方块棋盘"></div>
    <aside class="gl-side">
      <div class="gl-preview" aria-label="当前与下一颗方块颜色">
        <div class="gl-preview__item">
          <span class="gl-preview__label">当前</span>
          <span id="cur-dot" class="gl-dot gl-dot--1" aria-hidden="true"></span>
        </div>
        <div class="gl-preview__item">
          <span class="gl-preview__label">下一颗</span>
          <span id="next-dot" class="gl-dot gl-dot--2" aria-hidden="true"></span>
        </div>
      </div>
      <p class="gl-legend"><b>珊瑚</b> · <b>琥珀</b> · <b>翡翠</b> · <b>湖蓝</b> 四色轮流落下；横、竖、两条斜线任一方向连成 5 颗即消除，连续回合消除触发连击倍率。</p>
    </aside>
  </main>`,
  { hint: '点按空格落子 · 横竖斜五连消除 · 连续消除连击加倍 · 闯关满 3 线过关 / 无尽棋盘填满结束 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BOARD FULL</span>
    <h2 class="modal__title" id="modal-title">棋盘满了！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;