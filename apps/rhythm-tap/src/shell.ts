import { gameFrameHtml } from '@games/ui';

const LANE_HTML = [0, 1, 2, 3]
  .map(
    (lane) => /* html */ `
    <div class="rht-lane rht-lane--${lane}" data-lane="${lane}" aria-hidden="true">
      <span class="rht-lane__rail"></span>
      <span class="rht-lane__hit"></span>
    </div>`,
  )
  .join('');

const KEY_LABELS: ReadonlyArray<readonly [string, string, string]> = [
  ['0', '←', 'A'],
  ['1', '↓', 'S'],
  ['2', '↑', 'D'],
  ['3', '→', 'F'],
];

const KEYS_HTML = KEY_LABELS.map(
  ([lane, arrow, key]) => /* html */ `
    <button class="rht-key rht-key--${lane}" type="button" data-lane="${lane}" aria-label="${arrow} 轨 · 按键 ${key}">
      <span class="rht-key__arrow" aria-hidden="true">${arrow}</span>
      <span class="rht-key__letter" aria-hidden="true">${key}</span>
    </button>`,
).join('');

export const SHELL_RHYTHM_TAP =
  gameFrameHtml(
    'rht',
    /* html */ `
  <section class="stats stats--4" aria-label="节奏点击信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">准确率</span>
      <span class="stat__value" id="accuracy">0.0%</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <div class="rht-bar">
    <span class="rht-tag" id="mode-tag">晨光 · 标准</span>
    <p class="rht-status" id="status" role="status" aria-live="polite">跟着节拍，音符到达判定线时敲击</p>
    <span class="rht-progress" id="progress">0%</span>
  </div>

  <main id="stage" class="rht-wrap" aria-label="节奏点击游戏区">
    <div id="arena" class="rht-arena" role="application" aria-label="四轨下落音符区">
      <div class="rht-lanes" aria-hidden="true">${LANE_HTML}</div>
      <div id="notes-layer" class="rht-notes" aria-hidden="true"></div>
      <div class="rht-hitline" aria-hidden="true"><span></span></div>
      <div id="fx-layer" class="rht-fx" aria-hidden="true"></div>
    </div>
    <div id="keys" class="rht-keys" role="group" aria-label="轨道按键">${KEYS_HTML}</div>
    <p class="rht-tip">音符到判定线时按对应键 · 长条音符要按住到尾部 · 连击越高得分越多</p>
  </main>`,
    { hint: 'A S D F 或 ← ↓ ↑ → 敲击 · 长按音符按住 · R 重开' },
  ) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RESULT</span>
    <h2 class="modal__title" id="modal-title">完整跳完啦！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;