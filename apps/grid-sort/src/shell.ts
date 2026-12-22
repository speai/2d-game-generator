import { gameFrameHtml } from '@games/ui';

export const SHELL_GRID_SORT = gameFrameHtml(
  'gst',
  /* html */ `
  <section class="stats stats--4" aria-label="分类大师信息">
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">60</span>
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

  <p id="status" class="gst-status" role="status" aria-live="polite">看规则，把当前物品投进正确的分类箱</p>

  <main id="stage" class="gst-wrap" aria-label="分类大师操作区">
    <section class="gst-card" aria-label="分类台">
      <div class="gst-meta">
        <span id="rule-tag" class="gst-tag">按颜色 · 悠闲 60 秒</span>
        <span id="next-tag" class="gst-next-tag">下一件：—</span>
        <button id="btn-reset" class="gst-reset" type="button">重开</button>
      </div>

      <div class="gst-rule-row">
        <span class="gst-rule-label">本局规则</span>
        <strong id="rule-name" class="gst-rule-name">按颜色</strong>
        <span id="rule-hint" class="gst-rule-hint">红 / 黄 / 蓝</span>
      </div>

      <div class="gst-desk">
        <div id="item" class="gst-item" role="img" aria-label="当前物品"></div>
        <div class="gst-side">
          <span class="gst-side__label">下一件</span>
          <div id="next-item" class="gst-next" aria-hidden="true"></div>
        </div>
      </div>

      <div id="bins" class="gst-bins" role="group" aria-label="分类箱"></div>

      <div id="feedback" class="gst-feedback">点一下正确分类箱；也可以把物品拖到箱子上</div>
    </section>

    <p class="gst-legend">看清本局规则：按颜色、形状或点数分类 · 放对连击加分 · 放错不扣分但会清零连击 · 限时内尽可能多分对</p>
  </main>`,
  { hint: '点击分类箱或按 1–3 · 也可拖动物品 · R 重开 · 按当前规则分类' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TIME UP</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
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