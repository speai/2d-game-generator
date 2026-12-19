import { gameFrameHtml } from '@games/ui';

export const SHELL_MEMORY = gameFrameHtml(
  'gmemory',
  /* html */ `
  <section class="stats" aria-label="记忆进度">
    <div class="stat">
      <span class="stat__label">完成轮数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">音序长度</span>
      <span class="stat__value" id="round">2</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高轮数</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="memory-wrap">
    <div id="pads" class="memory-pads" role="group" aria-label="四个音序色块">
      <button class="memory-pad" data-pad="0" type="button" aria-label="音块 1">
        <span class="memory-pad__glyph" aria-hidden="true">♪</span>
        <span class="memory-pad__num" aria-hidden="true">1</span>
      </button>
      <button class="memory-pad" data-pad="1" type="button" aria-label="音块 2">
        <span class="memory-pad__glyph" aria-hidden="true">♫</span>
        <span class="memory-pad__num" aria-hidden="true">2</span>
      </button>
      <button class="memory-pad" data-pad="2" type="button" aria-label="音块 3">
        <span class="memory-pad__glyph" aria-hidden="true">♩</span>
        <span class="memory-pad__num" aria-hidden="true">3</span>
      </button>
      <button class="memory-pad" data-pad="3" type="button" aria-label="音块 4">
        <span class="memory-pad__glyph" aria-hidden="true">♬</span>
        <span class="memory-pad__num" aria-hidden="true">4</span>
      </button>
    </div>
  </main>

  <div class="toolbar">
    <div id="memory-status" class="memory-status" role="status">先看一遍…</div>
  </div>`,
  { hint: '先看四个色块依次亮起并记住顺序 · 轮到你时按同样顺序点一遍 · 每过一轮会多一个音' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SEQUENCE OVER</span>
    <h2 class="modal__title" id="modal-title">踩错节拍啦</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">完成轮数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高轮数</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再记一遍</button>
    </div>
  </div>
</div>`;