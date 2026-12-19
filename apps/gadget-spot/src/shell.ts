import { gameFrameHtml } from '@games/ui';

export const SHELL_SPOT = gameFrameHtml(
  'gspot',
  /* html */ `
  <section class="stats" aria-label="找不同进度">
    <div class="stat">
      <span class="stat__label">找到</span>
      <span class="stat__value" id="st-found">0/5</span>
    </div>
    <div class="stat">
      <span class="stat__label">失误</span>
      <span class="stat__value" id="st-misses">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="st-score">1000</span>
    </div>
  </section>

  <main class="spot-wrap">
    <div class="spot-panels">
      <div class="spot-panel" id="panel-left" role="img" aria-label="左图：原画">
        <span class="spot-panel__tag">原画</span>
        <div class="spot-art" id="art-left"></div>
        <div class="spot-rings" id="rings-left" aria-hidden="true"></div>
      </div>
      <div class="spot-panel" id="panel-right" role="img" aria-label="右图：点击找出不同之处">
        <span class="spot-panel__tag">找不同</span>
        <div class="spot-art" id="art-right"></div>
        <div class="spot-rings" id="rings-right" aria-hidden="true"></div>
      </div>
    </div>
  </main>

  <div class="toolbar">
    <div id="spot-status" class="spot-status" role="status">点击右图中不一样的地方</div>
    <button id="btn-hint" class="btn btn--ghost" type="button">提示 −80</button>
  </div>`,
  { hint: '左右两幅画有几处细节不同 · 点击右图对应位置圈出差异 · 提示会扣分，点错也会扣分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL FOUND</span>
    <h2 class="modal__title" id="modal-title">全部找到了</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">1000</span>
      </div>
      <div class="stat">
        <span class="stat__label">失误</span>
        <span class="stat__value" id="modal-misses">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳</span>
        <span class="stat__value" id="modal-best">1000</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">换一张再来</button>
    </div>
  </div>
</div>`;