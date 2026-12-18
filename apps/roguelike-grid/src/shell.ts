import { gameFrameHtml } from '@games/ui';

export const SHELL_DUNGEON = gameFrameHtml(
  'gdungeon',
  /* html */ `
  <section class="stats" aria-label="冒险信息">
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hp">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="gold">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">回合</span>
      <span class="stat__value" id="turn">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">楼层</span>
      <span class="stat__value" id="floor">1</span>
    </div>
  </section>

  <main class="dg-wrap">
    <div id="board" class="dg-board" role="grid" aria-label="地牢棋盘"></div>
    <p id="log" class="dg-log" aria-live="polite">探索地牢</p>
    <div class="dpad dg-dpad" role="group" aria-label="移动方向">
      <button type="button" class="dpad__btn" data-dir="up" aria-label="向上">▲</button>
      <button type="button" class="dpad__btn" data-dir="left" aria-label="向左">◀</button>
      <button type="button" class="dpad__btn" data-dir="down" aria-label="向下">▼</button>
      <button type="button" class="dpad__btn" data-dir="right" aria-label="向右">▶</button>
    </div>
  </main>`,
  { hint: '方向键 / WASD 或下方按钮移动 · 撞向怪物发起攻击 · 找药水与遗物 · 抵达出口通关' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">DUNGEON RESULT</span>
    <h2 class="modal__title" id="modal-title">冒险结束</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;