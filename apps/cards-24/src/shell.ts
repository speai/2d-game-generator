import { gameFrameHtml } from '@games/ui';

export const SHELL_CARDS_24 = gameFrameHtml(
  'm24',
  /* html */ `
  <section class="stats stats--4" aria-label="24 点信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余秒</span>
      <span class="stat__value" id="time">120</span>
    </div>
    <div class="stat">
      <span class="stat__label">已解</span>
      <span class="stat__value" id="solved">0/5</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="m24-status" role="status" aria-live="polite">用四张数字卡和运算符，组成等于 24 的算式</p>

  <main id="stage" class="m24-wrap" aria-label="24 点操作区">
    <section class="m24-card" aria-label="数字卡片与算式">
      <div class="m24-meta">
        <span id="progress" class="m24-progress">第 1/5 题</span>
        <span id="difficulty-tag" class="m24-tag">标准 · 120 秒</span>
        <button id="btn-reset" class="m24-reset" type="button">重开</button>
      </div>
      <div id="numbers" class="m24-numbers" role="group" aria-label="四张数字卡片"></div>
      <div id="expr" class="m24-expr" aria-live="polite">点数字卡片开始组合</div>
      <div id="feedback" class="m24-feedback">用每张数字卡一次，结果等于 24</div>
    </section>

    <div class="m24-ops" role="group" aria-label="括号与运算符">
      <button class="m24-op" type="button" data-paren="(" aria-label="左括号">(</button>
      <button class="m24-op" type="button" data-paren=")" aria-label="右括号">)</button>
      <button class="m24-op" type="button" data-op="+" aria-label="加号">+</button>
      <button class="m24-op" type="button" data-op="-" aria-label="减号">−</button>
      <button class="m24-op" type="button" data-op="×" aria-label="乘号">×</button>
      <button class="m24-op" type="button" data-op="÷" aria-label="除号">÷</button>
    </div>

    <div class="m24-actions">
      <button id="btn-back" class="btn btn--ghost m24-action" type="button">退格</button>
      <button id="btn-clear" class="btn btn--ghost m24-action" type="button">清空</button>
      <button id="btn-hint" class="btn btn--ghost m24-action" type="button">提示</button>
      <button id="btn-submit" class="btn btn--primary m24-action" type="button">提交</button>
    </div>

    <p class="m24-legend">每张数字卡恰好用一次 · 可用括号改变运算顺序 · 结果等于 24 即通过 · 提示会直接解出本题并只计 20 分。</p>
  </main>`,
  { hint: '点击数字卡和运算符组合 24 · 键盘 1–4 选卡，+ - * / 与括号，Enter 提交，Backspace 退格，H 提示，R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL SOLVED</span>
    <h2 class="modal__title" id="modal-title">五题全解！</h2>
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