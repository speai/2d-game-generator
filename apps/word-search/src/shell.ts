import { gameFrameHtml } from '@games/ui';

export const SHELL_WORD_SEARCH = gameFrameHtml(
  'ws',
  /* html */ `
  <section class="stats stats--4" aria-label="找词拼图信息">
    <div class="stat">
      <span class="stat__label">已找</span>
      <span class="stat__value" id="progress">0/8</span>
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

  <p id="status" class="ws-status" role="status" aria-live="polite">按直线依次点选相邻的字，拼出词表里的词语</p>

  <main id="stage" class="ws-wrap" aria-label="找词拼图操作区">
    <section class="ws-card" aria-label="字格与词表">
      <div class="ws-meta">
        <span id="found-count" class="ws-count">0/8 已找</span>
        <span id="deck-tag" class="ws-tag">自然风物 · 8×8</span>
        <button id="btn-reset" class="ws-reset" type="button">重开</button>
      </div>

      <div class="ws-main">
        <div class="ws-board-box">
          <div id="board" class="ws-board" role="grid" aria-label="找词字格"></div>
          <div id="selection" class="ws-selection" aria-live="polite">已选：—</div>
        </div>

        <aside class="ws-side" aria-label="待找词语">
          <span class="ws-side__label">本局词语</span>
          <ul id="word-list" class="ws-words"></ul>
          <div class="ws-tools">
            <button id="btn-hint" class="ws-tool" type="button">提示</button>
            <button id="btn-clear" class="ws-tool" type="button">清除</button>
          </div>
        </aside>
      </div>

      <div id="feedback" class="ws-feedback">从一个字开始，沿横、竖或斜线连选相邻字</div>
    </section>

    <p class="ws-legend">8 个词全部找齐即过关 · 正向或反向连选都算数，换方向或拼错会自动清空选择 · 提示会点亮一个未找词语的开头两格 · 最佳成绩保存在本机。</p>
  </main>`,
  { hint: '点相邻字连成词语 · 再次点最后一个字可回退 · 提示点亮开头 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL WORDS FOUND</span>
    <h2 class="modal__title" id="modal-title">全部找到！</h2>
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