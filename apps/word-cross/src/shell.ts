import { gameFrameHtml } from '@games/ui';

export const SHELL_WORD_CROSS = gameFrameHtml(
  'wc',
  /* html */ `
  <section class="stats stats--4" aria-label="填字游戏信息">
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">0/4</span>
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

  <p id="status" class="wc-status" role="status" aria-live="polite">按线索选中词条，再点候选字库填入汉字</p>

  <main id="stage" class="wc-wrap" aria-label="填字游戏操作区">
    <section class="wc-card" aria-label="迷你填字盘">
      <div class="wc-meta">
        <span id="entry-count" class="wc-count">0/4 词</span>
        <span id="deck-tag" class="wc-tag">自然风物 · 入门</span>
        <button id="btn-reset" class="wc-reset" type="button">重开</button>
      </div>

      <div class="wc-main">
        <div class="wc-board-box">
          <div id="cross-board" class="wc-board" role="grid" aria-label="填字盘面"></div>
          <div id="active-clue" class="wc-active-clue">当前线索：—</div>
        </div>

        <aside class="wc-side" aria-label="线索与候选字">
          <div id="clues" class="wc-clues" role="group" aria-label="横向与纵向线索"></div>
          <span class="wc-side__label">候选字库</span>
          <div id="bank" class="wc-bank" role="group" aria-label="候选汉字"></div>
          <div class="wc-tools">
            <button id="btn-hint" class="wc-tool" type="button">提示本词</button>
            <button id="btn-erase" class="wc-tool" type="button">擦除</button>
          </div>
        </aside>
      </div>

      <div id="feedback" class="wc-feedback">点线索或字格选中词条，再从候选字库点字填入</div>
    </section>

    <p class="wc-legend">入门 4 词含 2 个预填字，挑战 6 词无预填 · 填满一个词会自动核对，正确锁定并连击加分，错误会清空该词可编辑格 · 提示直接揭晓当前词条 · 最佳成绩保存在本机。</p>
  </main>`,
  { hint: '点线索或字格选词 · 点候选字填入 · Backspace 擦除 · H 提示 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">CROSSWORD COMPLETE</span>
    <h2 class="modal__title" id="modal-title">填字完成！</h2>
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