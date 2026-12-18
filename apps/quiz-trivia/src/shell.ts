import { gameFrameHtml } from '@games/ui';

export const SHELL_TRIVIA = gameFrameHtml(
  'qtrivia',
  /* html */ `
  <section class="stats" aria-label="答题信息">
    <div class="stat">
      <span class="stat__label">题目</span>
      <span class="stat__value" id="progress">1 / 10</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连对</span>
      <span class="stat__value" id="streak">0</span>
    </div>
  </section>

  <main class="qz-card" aria-live="polite">
    <div class="qz-card__meta">
      <span class="qz-card__label" id="q-bank">入门 · 经典模式</span>
      <span class="qz-card__tag" id="q-tag">第 1 题</span>
    </div>
    <p id="question" class="qz-card__meaning">题目加载中…</p>
    <p id="explain" class="qz-card__explain" hidden></p>
  </main>

  <div id="options" class="qz-options" role="group" aria-label="选项"></div>

  <div class="qz-foot">
    <p id="feedback" class="qz-feedback" role="status"></p>
    <div class="qz-foot__row">
      <button id="btn-next" class="btn btn--primary btn--block" type="button" disabled>选择答案后继续</button>
      <button id="btn-daily" class="btn btn--ghost qz-daily" type="button" aria-pressed="false">每日</button>
    </div>
  </div>`,
  { hint: '四选一 · 连对模式连续答对有加成 · 键盘 1-4 选择，回车下一题' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">QUIZ DONE</span>
    <h2 class="modal__title" id="modal-title">答完啦！</h2>
    <p class="modal__text" id="modal-text">看看这一轮答对了几道。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">答对</span>
        <span class="stat__value" id="modal-correct">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">历史最佳</span>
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