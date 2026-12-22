import { gameFrameHtml } from '@games/ui';

export const SHELL_BOARD_BINGO = gameFrameHtml(
  'bng',
  /* html */ `
  <section class="stats stats--4" aria-label="宾果信息">
    <div class="stat">
      <span class="stat__label">已叫</span>
      <span class="stat__value" id="calls">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连线</span>
      <span class="stat__value" id="lines">0/1</span>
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

  <p id="status" class="bng-status" role="status" aria-live="polite">听清叫号，点亮号码抢先连线</p>

  <main id="stage" class="bng-wrap" aria-label="宾果操作区">
    <section class="bng-table" aria-label="宾果牌桌">
      <div class="bng-head">
        <span id="mode-tag" class="bng-tag">经典 5×5</span>
        <span id="rival-tag" class="bng-rival">对手连线 0/1</span>
        <button id="btn-reset" class="bng-reset" type="button">重开</button>
      </div>

      <div class="bng-called">
        <span class="bng-called__label">已叫</span>
        <span id="called-number" class="bng-called__num">—</span>
        <span id="history" class="bng-history" aria-label="最近叫号"></span>
      </div>

      <div id="card" class="bng-card" role="group" aria-label="宾果卡片"></div>

      <div id="feedback" class="bng-feedback">读一读上方号码，在卡片上找到并点亮它</div>
    </section>

    <p class="bng-legend">自动叫号 · 点亮被叫到的号码 · 抢先对手连成横、竖或斜线 · 点错不会扣分，但会打断连击</p>
  </main>`,
  { hint: '点击号码格点亮 · 方向键移动 · R 重开 · 叫号后要赶在对手连线前完成' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BINGO!</span>
    <h2 class="modal__title" id="modal-title">宾果！连成一线</h2>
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