import { gameFrameHtml } from '@games/ui';

export const SHELL_WORDGUESS = gameFrameHtml(
  'qword-guess',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">剩余次数</span>
      <span class="stat__value" id="tries">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">已猜</span>
      <span class="stat__value" id="guesses">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">--</span>
    </div>
  </section>

  <p id="status" class="wd-status" role="status" aria-live="polite">猜一个单词</p>

  <main class="wd-wrap">
    <div id="board" class="wgrid" role="group" aria-label="猜词盘"></div>
    <div id="pad" class="wd-pad">
      <div id="keys" class="wkeys" aria-label="字母键盘" hidden></div>
      <div id="pool" class="wpool" aria-label="候选字" hidden></div>
    </div>
  </main>

  <div class="toolbar">
    <button id="btn-back" class="btn btn--ghost btn--sm" type="button">退格</button>
    <button id="btn-enter" class="btn btn--primary btn--sm" type="button">提交</button>
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日</button>
  </div>`,
  { hint: '绿色=位置正确 · 黄色=存在但位置不对 · 灰色=不含该字母/字 · 键盘可直接输入' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">WORDGUESS</span>
    <h2 class="modal__title" id="modal-title">猜中了！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">用了几次</span>
        <span class="stat__value" id="modal-tries">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳</span>
        <span class="stat__value" id="modal-best">--</span>
      </div>
    </div>
    <p id="modal-daily" class="daily-line" hidden></p>
    <div id="modal-days" class="daily-days" hidden></div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;