import { gameFrameHtml } from '@games/ui';

export const SHELL_KIDS_MATH = gameFrameHtml(
  'kmt',
  /* html */ `
  <section class="stats stats--4" aria-label="儿童数学信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">答对</span>
      <span class="stat__value" id="correct">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连对</span>
      <span class="stat__value" id="streak">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="kmt-bar">
    <span class="kmt-tag" id="mode-tag">5–6 岁</span>
    <p class="kmt-status" id="status" role="status" aria-live="polite">选一个答案吧</p>
    <span class="kmt-progress" id="progress">1/10</span>
  </div>

  <main id="stage" class="kmt-wrap" aria-label="儿童数学游戏区">
    <section class="kmt-card" aria-label="题目">
      <div class="kmt-meta">
        <span class="kmt-kind" id="kind-tag">加法</span>
        <span class="kmt-index" id="q-index">第 1 / 10 题</span>
      </div>
      <div id="visual" class="kmt-visual" hidden></div>
      <p id="prompt" class="kmt-prompt">算一算，得多少？</p>
      <p id="stem" class="kmt-stem">1 + 1 = ?</p>
    </section>

    <div id="options" class="kmt-options" role="group" aria-label="选项"></div>

    <p id="explain" class="kmt-explain" role="status" aria-live="polite">选一个答案吧，答完会告诉你为什么</p>

    <button id="btn-next" class="btn btn--primary kmt-next" type="button" hidden>下一题 →</button>
  </main>

  <p class="kmt-legend">1–4 或点按钮选答案 · 连对越多得分越高（最高 ×2）· 答错也会给出讲解</p>`,
  { hint: '1–4 选答案 · Enter 下一题 · R 换题' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL DONE</span>
    <h2 class="modal__title" id="modal-title">全部答完啦！</h2>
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