import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_CARDS = gameFrameHtml(
  'qc',
  /* html */ `
  <section class="stats stats--4" aria-label="知识卡片信息">
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">0/8</span>
    </div>
    <div class="stat">
      <span class="stat__label">熟悉</span>
      <span class="stat__value" id="good">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="qc-status" role="status" aria-live="polite">先在心里回想答案，再点“翻看答案”</p>

  <main id="stage" class="qc-wrap" aria-label="知识卡片操作区">
    <section class="qc-card" aria-label="当前卡片">
      <div class="qc-meta">
        <span id="card-count" class="qc-count">第 1/8 张</span>
        <span id="pass-badge" class="qc-badge" hidden>复习</span>
        <span id="deck-tag" class="qc-tag">自然科学 · 翻卡记忆</span>
        <button id="btn-reset" class="qc-reset" type="button">重开</button>
      </div>

      <div id="card-question" class="qc-question">—</div>

      <div id="card-answer" class="qc-answer" hidden>
        <span class="qc-answer__label">答案</span>
        <span id="answer-text" class="qc-answer__text"></span>
      </div>
      <p id="card-note" class="qc-note" hidden></p>

      <div id="study-actions" class="qc-study">
        <button id="btn-flip" class="btn btn--primary btn--block" type="button">翻看答案</button>
        <div id="rating-row" class="qc-rating" hidden>
          <button id="btn-again" class="qc-rate qc-rate--again" type="button">不认识</button>
          <button id="btn-hard" class="qc-rate qc-rate--hard" type="button">模糊</button>
          <button id="btn-good" class="qc-rate qc-rate--good" type="button">认识</button>
        </div>
      </div>

      <div id="quiz-actions" class="qc-quiz" hidden>
        <div id="choices" class="qc-choices" role="group" aria-label="答案选项"></div>
        <button id="btn-next" class="btn btn--primary btn--block" type="button" disabled>下一题</button>
      </div>

      <div id="feedback" class="qc-feedback">想好后翻卡，看看自己记得多少</div>
    </section>

    <p class="qc-legend">翻卡记忆：先回想再翻卡，按“认识 / 模糊 / 不认识”评价，不认识的卡片会在本轮再出现一次 · 选择题：选出正确答案后进入下一题 · 熟练度保存在本机。</p>
  </main>`,
  { hint: '翻卡：Space/Enter 翻答案，1 不认识 · 2 模糊 · 3 认识；测验：1–4 选答案，Enter 下一题 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SESSION COMPLETE</span>
    <h2 class="modal__title" id="modal-title">记忆完成！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本轮得分</span>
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