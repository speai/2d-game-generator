import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_LANGUAGE = gameFrameHtml(
  'gql',
  /* html */ `
  <section class="stats stats--4" aria-label="外语闯关信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <p id="status" class="gql-status" role="status" aria-live="polite">选择正确释义，连击越高得分越多</p>

  <main id="stage" class="gql-wrap" aria-label="外语闯关操作区">
    <section class="gql-card" aria-label="当前题目">
      <div class="gql-meta">
        <span id="progress" class="gql-progress">第 1/8 题</span>
        <span id="lang-tag" class="gql-tag">英语 · 进阶</span>
        <button id="btn-reset" class="gql-reset" type="button">重开</button>
      </div>
      <div class="gql-prompt">
        <span id="kind-label" class="gql-kind">看词选义</span>
        <div id="prompt-word" class="gql-word" lang="en">—</div>
        <button id="btn-speak" class="gql-speak" type="button" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>
          <span id="speak-label">播放发音</span>
        </button>
        <p id="prompt-sub" class="gql-sub">选出正确的中文释义</p>
      </div>
    </section>

    <section class="gql-answers" aria-label="作答区">
      <div id="options" class="gql-options" role="group" aria-label="选项"></div>
      <div id="spell" class="gql-spell" hidden>
        <div id="spell-answer" class="gql-spell-answer" aria-live="polite">—</div>
        <div id="tiles" class="gql-tiles" role="group" aria-label="字母块"></div>
        <div class="gql-spell-actions">
          <button id="btn-erase" class="btn btn--ghost gql-spell-btn" type="button">退格</button>
          <button id="btn-submit" class="btn btn--primary gql-spell-btn" type="button">提交拼写</button>
        </div>
      </div>
      <p id="feedback" class="gql-feedback" aria-live="polite">点选项作答，答错会失去一颗心</p>
      <button id="btn-next" class="btn btn--primary btn--block gql-next" type="button" hidden>下一题</button>
    </section>

    <p class="gql-legend">每局 8 题 · 3 颗心 · 连击越高得分越多 · 结束按正确率评 1–3 星</p>
  </main>`,
  { hint: '选义 / 选词 / 拼写：点选项或按 1–4 键 · 拼写题点字母块或直接键盘输入，Backspace 退格，Enter 提交 / 下一题 · 听音题点“播放发音”再听一遍 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LANGUAGE COMPLETE</span>
    <h2 class="modal__title" id="modal-title">闯关完成！</h2>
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