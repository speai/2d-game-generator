import { gameFrameHtml } from '@games/ui';

export const SHELL_PATH = gameFrameHtml(
  'gpath',
  /* html */ `
  <section class="stats" aria-label="一笔画进度">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="st-time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="st-hints">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">—</span>
    </div>
  </section>

  <p id="status" class="go-status gp-status" role="status" aria-live="polite">从「起」出发，一笔经过全部格子到达「终」</p>

  <main class="gp-wrap">
    <div id="board" class="gp-board" role="group" aria-label="一笔画棋盘"></div>
  </main>

  <div class="toolbar gp-toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">撤销一步</button>
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示</button>
    <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重来</button>
  </div>`,
  { hint: '从左上角「起」出发，沿上下左右相邻格一笔走遍全盘，最后停在「终」· 可按住拖动或逐格点按 · 提示会标出下一格' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">PATH COMPLETE</span>
    <h2 class="modal__title" id="modal-title">一笔画成！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">换一题</button>
    </div>
  </div>
</div>`;