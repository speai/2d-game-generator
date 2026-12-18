import { gameFrameHtml } from '@games/ui';

export const SHELL_IDIOM = gameFrameHtml(
  'gidiom',
  /* html */ `
  <section class="stats" aria-label="答题信息">
    <div class="stat">
      <span class="stat__label">题目</span>
      <span class="stat__value" id="progress">1 / 10</span>
    </div>
    <div class="stat">
      <span class="stat__label">答对</span>
      <span class="stat__value" id="correct">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连对</span>
      <span class="stat__value" id="streak">0</span>
    </div>
  </section>

  <main class="qz-card" aria-live="polite">
    <span class="qz-card__label">这个释义说的是哪个成语？</span>
    <p id="meaning" class="qz-card__meaning">形容做事专心，没有别的念头。</p>
    <p id="hint" class="qz-card__hint" hidden></p>
  </main>

  <div id="options" class="qz-options" role="group" aria-label="选项"></div>

  <div class="qz-foot">
    <p id="feedback" class="qz-feedback" role="status"></p>
    <button id="btn-next" class="btn btn--primary btn--block" type="button" disabled>选择答案后继续</button>
  </div>`,
  { hint: '看释义选出对应的成语 · 答对连击 · 共 10 题' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">QUIZ DONE</span>
    <h2 class="modal__title" id="modal-title">答完啦！</h2>
    <p class="modal__text" id="modal-text">看看这局答对了几道。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">答对</span>
        <span class="stat__value" id="modal-correct">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳连对</span>
        <span class="stat__value" id="modal-streak">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">历史最佳</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;