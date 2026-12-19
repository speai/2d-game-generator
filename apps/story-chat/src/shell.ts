import { gameFrameHtml } from '@games/ui';

export const SHELL_STORY_CHAT = gameFrameHtml(
  'gchat',
  /* html */ `
  <section class="stats" aria-label="案件进度">
    <div class="stat">
      <span class="stat__label">线索</span>
      <span class="stat__value" id="st-clues">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">对话轮次</span>
      <span class="stat__value" id="st-turns">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">已读结局</span>
      <span class="stat__value" id="endings">0/3</span>
    </div>
  </section>

  <main class="chat-shell">
    <header class="chat-head">
      <span class="chat-avatar" id="chat-avatar" aria-hidden="true">林</span>
      <div class="chat-who">
        <span class="chat-name" id="chat-name">林夏</span>
        <span class="chat-role" id="chat-role">失主</span>
      </div>
      <span class="chat-case" id="chat-case">失物招领处</span>
    </header>

    <div class="chat-messages" id="messages" role="log" aria-live="polite" aria-label="对话记录"></div>

    <div class="chat-side">
      <div class="chat-clues" aria-label="已获得的线索">
        <span class="chat-clues__label">线索</span>
        <div id="clue-list" class="clue-list"><span class="clue clue--empty">尚未发现线索</span></div>
      </div>
      <div id="replies" class="chat-replies" role="group" aria-label="回复选项"></div>
    </div>
  </main>

  <div class="toolbar">
    <div id="chat-status" class="chat-status" role="status">对方正在输入…</div>
  </div>`,
  { hint: '点选回复推进对话 · 问出关键线索后才能锁定正确答案 · 每个案件有 3 个结局' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">CASE CLOSED</span>
    <h2 class="modal__title" id="modal-title">案子结了</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">线索</span>
        <span class="stat__value" id="modal-clues">0/3</span>
      </div>
      <div class="stat">
        <span class="stat__label">对话轮次</span>
        <span class="stat__value" id="modal-turns">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">已读结局</span>
        <span class="stat__value" id="modal-endings">1/3</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">重新调查</button>
    </div>
  </div>
</div>`;