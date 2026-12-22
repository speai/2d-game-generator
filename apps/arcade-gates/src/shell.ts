import { gameFrameHtml } from '@games/ui';

export const SHELL_ARCADE_GATES = gameFrameHtml(
  'gat',
  /* html */ `
  <section class="stats stats--4" aria-label="数字门跑酷信息">
    <div class="stat">
      <span class="stat__label">人数</span>
      <span class="stat__value" id="crowd">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">0/10</span>
    </div>
    <div class="stat">
      <span class="stat__label">峰值</span>
      <span class="stat__value" id="peak">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="gat-bar">
    <span class="gat-tag" id="mode-tag">新手 · 1 人</span>
    <p class="gat-status" id="status" role="status" aria-live="polite">看准加减乘除，切到数字更大的门</p>
  </div>

  <main id="stage" class="gat-wrap" aria-label="数字门跑酷游戏区">
    <div class="gat-stage-inner">
      <div id="track" class="gat-track" role="application" aria-label="双车道赛道">
        <div class="gat-road" aria-hidden="true"></div>
        <div class="gat-lane-col gat-lane-col--left" id="lane-left" aria-hidden="true"></div>
        <div class="gat-lane-col gat-lane-col--right" id="lane-right" aria-hidden="true"></div>
        <div class="gat-line" aria-hidden="true"></div>
        <div id="gates-layer" class="gat-gates" aria-hidden="true"></div>
        <div id="runner" class="gat-runner" aria-hidden="true">
          <span class="gat-runner__dots" id="runner-dots"></span>
          <span class="gat-runner__count" id="runner-count">1</span>
        </div>
        <div id="fx-layer" class="gat-fx" aria-hidden="true"></div>
        <div id="flash" class="gat-flash" aria-hidden="true"></div>
      </div>
      <div class="gat-controls" id="controls">
        <button id="btn-left" class="btn gat-lane-btn" type="button" aria-label="切到左车道">◀ 左门</button>
        <button id="btn-right" class="btn gat-lane-btn" type="button" aria-label="切到右车道">右门 ▶</button>
      </div>
    </div>
  </main>

  <p class="gat-legend">+ 与 × 变多，− 与 ÷ 变少 · 人群归零出局 · 10 道门后看终点</p>`,
  { hint: '← → / A D 或点按钮切换车道 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FINISH</span>
    <h2 class="modal__title" id="modal-title">到达终点！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">最终人数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高纪录</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;