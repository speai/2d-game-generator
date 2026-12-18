import { gameFrameHtml } from '@games/ui';

export const SHELL_CARDS = gameFrameHtml(
  'gcards',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hp">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">楼层</span>
      <span class="stat__value" id="floor">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="gold">0</span>
    </div>
  </section>

  <main class="cr-wrap">
    <section id="enemy" class="cr-enemy" aria-label="敌人">
      <div class="cr-enemy__head">
        <span class="cr-enemy__name" id="enemy-name">敌人</span>
        <span class="cr-enemy__intent" id="enemy-atk">攻击 0</span>
      </div>
      <div class="cr-bar"><i id="enemy-hp-bar" class="cr-bar__fill"></i></div>
      <div class="cr-enemy__meta">
        <span id="enemy-hp-text">0 / 0</span>
        <span id="pile">抽 0 · 弃 0</span>
      </div>
    </section>

    <section id="reward" class="cr-reward" hidden aria-label="战利品">
      <h2 class="cr-reward__title">战斗胜利 · 选择一项奖励</h2>
      <div id="reward-list" class="cr-reward__list"></div>
    </section>

    <div class="cr-energy">
      <span class="cr-energy__label">能量</span>
      <span class="cr-energy__value" id="energy">3/3</span>
      <span class="cr-block">护盾 <b id="block">0</b></span>
      <span id="turn">第 1 回合</span>
    </div>

    <div id="hand" class="cr-hand" role="group" aria-label="手牌"></div>
  </main>

  <div class="toolbar">
    <button id="btn-end" class="btn btn--primary btn--sm" type="button">结束回合</button>
  </div>`,
  { hint: '点手牌出牌 · 护盾可抵消敌人本回合伤害 · 结束回合后敌人行动' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RUN RESULT</span>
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