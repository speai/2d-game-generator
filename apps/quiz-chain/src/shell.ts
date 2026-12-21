import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_CHAIN = gameFrameHtml(
  'qch',
  /* html */ `
  <section class="stats stats--4" aria-label="成语接龙信息">
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">60</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="qch-status" role="status" aria-live="polite">选出能接上末字的成语</p>

  <main id="stage" class="qch-wrap" aria-label="成语接龙操作区">
    <section class="qch-card" aria-label="当前接龙">
      <div class="qch-meta">
        <span id="step-count" class="qch-count">第 1/8 步</span>
        <span id="deck-tag" class="qch-tag">顺遂 · 60 秒</span>
        <button id="btn-reset" class="qch-reset" type="button">重开</button>
      </div>

      <div id="chain" class="qch-chain" aria-label="已接上的成语"></div>

      <div class="qch-prompt">
        <span class="qch-prompt__label">当前成语</span>
        <div id="current-idiom" class="qch-idiom">一帆风顺</div>
        <span class="qch-prompt__hint">下面哪个成语能以「<b id="last-char">风</b>」开头？</span>
      </div>

      <div id="choices" class="qch-choices" role="group" aria-label="候选成语"></div>

      <div id="feedback" class="qch-feedback">读一读当前成语的最后一个字，再接下一句</div>
    </section>

    <p class="qch-legend">每关 8 步，答对继续下一回合；答错会排除该选项并清空连击 · 60/90 秒内完成 · 最佳成绩保存在本机。</p>
  </main>`,
  { hint: '1–4 选成语 · R 重开 · 每步四选一，选出能以当前末字开头的成语' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">CHAIN COMPLETE</span>
    <h2 class="modal__title" id="modal-title">接龙完成！</h2>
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