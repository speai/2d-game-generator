import { gameFrameHtml } from '@games/ui';

export const SHELL_STORY_CHOICES = gameFrameHtml(
  'gstory',
  /* html */ `
  <section class="stats" aria-label="故事进度">
    <div class="stat">
      <span class="stat__label">章节</span>
      <span class="stat__value" id="chapter">1/4</span>
    </div>
    <div class="stat">
      <span class="stat__label">洞察</span>
      <span class="stat__value" id="st-insight">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">温度</span>
      <span class="stat__value" id="st-warmth">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">勇气</span>
      <span class="stat__value" id="st-courage">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">结局</span>
      <span class="stat__value" id="endings">0/3</span>
    </div>
  </section>

  <main class="story-wrap">
    <article id="story-card" class="story-card" aria-live="polite">
      <div class="story-card__top">
        <span class="story-card__chapter" id="story-chapter">第一章 · 雨夜书铺</span>
        <span class="story-card__title" id="story-title">旧书铺的灯</span>
      </div>
      <div class="story-lines" id="story-lines"></div>
      <div class="story-choices" id="story-choices" role="group" aria-label="选项"></div>
    </article>
  </main>

  <div class="toolbar">
    <div id="story-status" class="story-status" role="status">雨夜开始了…</div>
    <button id="btn-origin" class="btn btn--ghost" type="button">从头读</button>
  </div>`,
  { hint: '读完每一段，点选你的回应 · 选项会改变洞察、温度与勇气 · 每个故事有 3 个结局' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ENDING</span>
    <h2 class="modal__title" id="modal-title">故事结局</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">洞察</span>
        <span class="stat__value" id="modal-insight">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">温度</span>
        <span class="stat__value" id="modal-warmth">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">勇气</span>
        <span class="stat__value" id="modal-courage">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">已读结局</span>
        <span class="stat__value" id="modal-endings">1/3</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再读一遍</button>
    </div>
  </div>
</div>`;