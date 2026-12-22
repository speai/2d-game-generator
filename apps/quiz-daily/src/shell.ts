import { gameFrameHtml } from '@games/ui';

const OPTIONS_HTML = ['A', 'B', 'C', 'D']
  .map(
    (label, i) => /* html */ `
      <button class="qzd-opt" type="button" data-choice="${i}" aria-label="选项 ${label}">
        <span class="qzd-opt__key" aria-hidden="true">${label}</span>
        <span class="qzd-opt__text" id="opt-${i}"></span>
      </button>`,
  )
  .join('');

export const SHELL_QUIZ_DAILY =
  gameFrameHtml(
    'qzd',
    /* html */ `
  <section class="stats stats--4" aria-label="每日一题信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连对</span>
      <span class="stat__value" id="streak-run">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">今日最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连续</span>
      <span class="stat__value" id="streak-days">0天</span>
    </div>
  </section>

  <div class="qzd-bar">
    <span class="qzd-tag" id="pack-tag">自然冷知识</span>
    <p class="qzd-status" id="status" role="status" aria-live="polite">每天 5 题，答对连对加分</p>
    <span class="qzd-date" id="date-label">12 月 22 日</span>
  </div>

  <main id="stage" class="qzd-wrap" aria-label="每日一题游戏区">
    <div id="calendar" class="qzd-cal" aria-label="近 7 天打卡日历"></div>

    <div id="qcard" class="qzd-card">
      <div id="qscroll" class="qzd-card__scroll">
        <div class="qzd-meta">
          <span class="qzd-meta__index" id="q-index">第 1/5 题</span>
          <span class="qzd-meta__sub" id="q-pack-sub">动物、植物与星空的小秘密</span>
        </div>

        <h2 id="question" class="qzd-question"></h2>

        <div id="options" class="qzd-options" role="group" aria-label="答案选项">${OPTIONS_HTML}</div>

        <div id="feedback" class="qzd-feedback" hidden>
          <div class="qzd-feedback__head">
            <span class="qzd-feedback__icon" id="fb-icon" aria-hidden="true">✓</span>
            <div class="qzd-feedback__titles">
              <strong id="fb-title" class="qzd-feedback__title">答对了！</strong>
              <span id="fb-detail" class="qzd-feedback__detail"></span>
            </div>
          </div>
          <p class="qzd-explain"><span class="qzd-label">解析</span><span id="fb-explain"></span></p>
          <p class="qzd-fact"><span class="qzd-label qzd-label--fact">冷知识</span><span id="fb-fact"></span></p>
        </div>
      </div>

      <button id="next-btn" class="qzd-next" type="button" hidden>下一题 →</button>
      <div id="fx-layer" class="qzd-fx" aria-hidden="true"></div>
    </div>

    <p class="qzd-tip">键盘 1–4 或 A–D 选答案 · 答完看解析与冷知识 · 每天 5 题，同一天题目相同</p>
  </main>`,
    { hint: '1–4 / A–D 选答案 · Enter 下一题 · R 重开' },
  ) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RESULT</span>
    <h2 class="modal__title" id="modal-title">今日成绩</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">今日最佳</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;