import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_TYPING = gameFrameHtml(
  'qt',
  /* html */ `
  <section class="stats stats--4" aria-label="打字练习信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">准确率</span>
      <span class="stat__value" id="accuracy">100%</span>
    </div>
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">1/5</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="qt-status" role="status" aria-live="polite">照着上方文字输入，标点与大小写需一致</p>

  <main id="stage" class="qt-wrap" aria-label="打字练习操作区">
    <section class="qt-card" aria-label="练习文本与输入">
      <div class="qt-meta">
        <span id="round-tag" class="qt-round">第 1/5 句</span>
        <span id="mode-tag" class="qt-tag">English · 单词</span>
        <button id="btn-reset" class="qt-reset" type="button">重开</button>
      </div>

      <div id="prompt" class="qt-prompt" aria-live="polite"></div>

      <input
        id="type-input"
        class="qt-input"
        type="text"
        inputmode="text"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        placeholder="在这里输入上方文字"
        aria-label="打字输入框"
      />

      <div id="feedback" class="qt-feedback">逐字对照上方文字，输入正确会自动变绿</div>
    </section>

    <button id="btn-skip" class="btn btn--ghost btn--block qt-skip" type="button">跳过本句</button>

    <p class="qt-legend">照着上方文字逐字输入，标点与大小写需一致 · 每句完成自动进入下一句 · 跳过不计分 · 中文请使用输入法直接输入。</p>
  </main>`,
  { hint: '点击输入框或用键盘输入上方文字，完成后自动进入下一句 · 输入时字母键不会被快捷键拦截 · Esc 退出输入框 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TYPING COMPLETE</span>
    <h2 class="modal__title" id="modal-title">练习完成！</h2>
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