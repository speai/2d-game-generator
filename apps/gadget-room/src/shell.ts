import { gameFrameHtml } from '@games/ui';

export const SHELL_GADGET_ROOM =
  gameFrameHtml(
    'ggr',
    /* html */ `
  <section class="stats stats--4" aria-label="密室逃脱进度">
    <div class="stat">
      <span class="stat__label">房间</span>
      <span class="stat__value" id="chapter">1/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">调查</span>
      <span class="stat__value" id="progress">0/4</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">失误</span>
      <span class="stat__value" id="mistakes">0</span>
    </div>
  </section>

  <main class="ggr-main">
    <div class="ggr-stage-wrap">
      <div id="stage" class="ggr-stage" data-theme="manor" data-room="manor-study" role="application" aria-label="密室场景：点击可调查的物件，选中背包物品后再点场景使用">
        <div class="ggr-scene" aria-hidden="true"></div>
        <div class="ggr-head">
          <div class="ggr-head__text">
            <span class="ggr-head__theme" id="room-theme">暮钟老宅</span>
            <span class="ggr-head__chapter" id="room-chapter">第一间 · 书房晨光</span>
          </div>
          <span class="ggr-dots" id="chapter-dots" aria-hidden="true"></span>
        </div>
        <div class="ggr-hotspots" id="hotspots"></div>
      </div>
    </div>

    <p class="ggr-story" aria-live="polite"><span class="ggr-story__mark" aria-hidden="true">书</span><span id="story-text">先看看房间里有什么线索。</span></p>

    <div class="ggr-bag" id="bag" role="group" aria-label="背包"></div>

    <div class="ggr-controls">
      <span class="ggr-tip" id="bag-tip">选物品后再点场景，或点另一件物品尝试组合</span>
      <button id="btn-hint" class="btn btn--ghost btn--sm ggr-hint" type="button">提示</button>
    </div>
  </main>`,
    { hint: '点发光的物件调查，物品选中后再点机关使用 · 两件物品可试组合 · 卡住就点「提示」 · 右上角 ↻ 重开' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ROOM ESCAPED</span>
    <h2 class="modal__title" id="modal-title">逃出这间房！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label" id="modal-score-label">本间得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label" id="modal-best-label">最佳纪录</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">下一间</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">重开本主题</button>
    </div>
  </div>
</div>`;