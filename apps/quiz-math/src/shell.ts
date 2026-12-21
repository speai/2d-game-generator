import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_MATH = gameFrameHtml(
  'qm',
  /* html */ `
  <section class="stats stats--4" aria-label="速算闯关信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余秒</span>
      <span class="stat__value" id="time">60</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="qm-status" role="status" aria-live="polite">点数字键输入答案，再按“确定”提交</p>

  <main id="stage" class="qm-wrap" aria-label="速算闯关操作区">
    <section class="qm-card" aria-label="当前题目">
      <div class="qm-meta">
        <span id="progress" class="qm-progress">第 1/10 题</span>
        <span id="difficulty-tag" class="qm-tag">标准 · 60 秒</span>
        <button id="btn-reset" class="qm-reset" type="button">重开</button>
      </div>
      <div id="question" class="qm-question">—</div>
      <div id="answer" class="qm-answer" aria-live="polite">—</div>
      <div id="feedback" class="qm-feedback">把答案填进下方数字键</div>
    </section>

    <div id="keypad" class="qm-keypad" role="group" aria-label="数字键盘">
      <button class="qm-key" type="button" data-key="1">1</button>
      <button class="qm-key" type="button" data-key="2">2</button>
      <button class="qm-key" type="button" data-key="3">3</button>
      <button class="qm-key" type="button" data-key="4">4</button>
      <button class="qm-key" type="button" data-key="5">5</button>
      <button class="qm-key" type="button" data-key="6">6</button>
      <button class="qm-key" type="button" data-key="7">7</button>
      <button class="qm-key" type="button" data-key="8">8</button>
      <button class="qm-key" type="button" data-key="9">9</button>
      <button class="qm-key qm-key--fn" type="button" data-key="back" aria-label="退格">⌫</button>
      <button class="qm-key" type="button" data-key="0">0</button>
      <button class="qm-key qm-key--go" type="button" data-key="submit">确定</button>
    </div>

    <p class="qm-legend">每局 10 题 · 连击越高单题得分越多 · 答错不扣分但会中断连击 · 超时自动结算。</p>
  </main>`,
  { hint: '点屏幕数字键或直接键盘输入答案，Enter 提交，Backspace 退格 · 连击越高得分越多 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">DRILL COMPLETE</span>
    <h2 class="modal__title" id="modal-title">速算完成！</h2>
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