import { gameFrameHtml } from '@games/ui';

export const SHELL_NONOGRAM = gameFrameHtml(
  'gnonogram',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">图案</span>
      <span class="stat__value stat__value--text" id="pattern">—</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最少步数</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="nono-wrap">
    <div id="board" class="nboard" role="grid" aria-label="数织棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-mark" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">划叉 关</button>
    <button id="btn-clear" class="btn btn--ghost btn--sm" type="button">清空</button>
    <button id="btn-next" class="btn btn--ghost btn--sm" type="button">换一题</button>
  </div>`,
  { hint: '点格子涂色 · 开启「划叉」标记空格 · 行列数字是连续涂格的长度' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">PICTURE COMPLETE</span>
    <h2 class="modal__title" id="modal-title">图案完成！</h2>
    <p class="modal__text" id="modal-text">干得漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最少步数</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">下一幅</button>
    </div>
  </div>
</div>`;