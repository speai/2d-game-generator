import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_DUO = gameFrameHtml(
  'qdu',
  /* html */ `
  <section class="stats stats--4" aria-label="对战信息">
    <div class="stat">
      <span class="stat__label">题号</span>
      <span class="stat__value" id="progress">1/6</span>
    </div>
    <div class="stat">
      <span class="stat__label">玩家 1</span>
      <span class="stat__value" id="p1-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">玩家 2</span>
      <span class="stat__value" id="p2-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高分</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="qdu-status" role="status" aria-live="polite">玩家 1 先答题，同屏轮流作答</p>

  <main id="stage" class="qdu-wrap" aria-label="同屏对战答题操作区">
    <section class="qdu-card" aria-label="答题卡">
      <div class="qdu-board" aria-label="对战计分板">
        <div class="qdu-player qdu-player--p1" data-player="0" id="player-0">
          <span class="qdu-player__name">玩家 1</span>
          <strong class="qdu-player__score" id="p1-big">0</strong>
          <span class="qdu-player__streak" id="p1-streak">连击 0</span>
        </div>
        <span class="qdu-vs" aria-hidden="true">VS</span>
        <div class="qdu-player qdu-player--p2" data-player="1" id="player-1">
          <span class="qdu-player__name">玩家 2</span>
          <strong class="qdu-player__score" id="p2-big">0</strong>
          <span class="qdu-player__streak" id="p2-streak">连击 0</span>
        </div>
      </div>

      <div class="qdu-meta">
        <span id="deck-tag" class="qdu-tag">自然常识 · 6 题</span>
        <span id="turn-tag" class="qdu-turn">玩家 1 的回合</span>
        <button id="btn-reset" class="qdu-reset" type="button">重开</button>
      </div>

      <div class="qdu-qbox">
        <span id="q-index" class="qdu-qnum">第 1 / 6 题</span>
        <h2 id="question" class="qdu-question">题目加载中…</h2>
      </div>

      <div id="options" class="qdu-options" role="group" aria-label="答案选项"></div>

      <div class="qdu-answer-row">
        <span id="feedback" class="qdu-feedback">双方轮流答题，答对得 100 分，连对还有加成</span>
        <button id="btn-next" class="qdu-next" type="button" hidden>下一题 →</button>
      </div>

      <div id="explain" class="qdu-explain">每题作答后会给出简短解析</div>
    </section>

    <p class="qdu-legend">两位玩家同屏轮流作答 · 答对 +100 分，连对每次再加 10% · 全部题目答完后总分高者获胜，同分比答对题数 · 最高分记录保存在本机</p>
  </main>`,
  { hint: '1–4 或点击选项作答 · Enter 下一题 · R 重开 · 玩家 1 与玩家 2 轮流答题' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">MATCH OVER</span>
    <h2 class="modal__title" id="modal-title">对战结束</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">玩家 1</span>
        <span class="stat__value" id="modal-p1">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">玩家 2</span>
        <span class="stat__value" id="modal-p2">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;