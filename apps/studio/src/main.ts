import './style.css';
import type { ThemeName } from '@games/ui';
import qrcode from 'qrcode-generator';
import { deriveBrandStyle, isAllowedLogoDataUrl, normalizeHex, type BrandColorStyle } from './brand';
import { EXPORT_LANGS, choiceLabelFor, optionLabelFor, templateCopyFor, type ExportLang } from './i18n';
import {
  CATEGORIES,
  SKINS,
  TEMPLATES,
  TEMPLATE_CATEGORY,
  TEMPLATE_KEYWORDS,
  THEME_COLORS,
  UPCOMING,
  templateById,
  type SkinSpec,
  type TemplateCategory,
  type TemplateId,
  type TemplateSpec,
} from './catalog';
import { composeGameHtml, type RuntimeConfig, type SkinLook } from './compose';
import { buildPwaZip, renderPwaIconPng, type PwaIcon } from './pwa';

const root = document.getElementById('studio');
if (!root) throw new Error('Missing #studio root');

function qs<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

const ID_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

interface StudioState {
  templateId: TemplateId;
  answers: Record<string, string>;
  name: string;
  tagline: string;
  desc: string;
  id: string;
  suffix: string;
  nameTouched: boolean;
  taglineTouched: boolean;
  descTouched: boolean;
  idTouched: boolean;
  skin: ThemeName;
  /** Studio 2.0: optional custom brand accent (normalized #rrggbb) overriding the selected skin's --accent. */
  customAccent: string | null;
  /** Studio 2.0: local-only uploaded logo data URL (used as favicon / icon). */
  logoDataUrl: string | null;
  /** Studio 2.0 basic export language (zh/en dictionary for template copy + option labels). */
  lang: ExportLang;
  query: string;
  category: TemplateCategory | 'all';
  favOnly: boolean;
}

function randomSuffix(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint8Array(4);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => alphabet[b % alphabet.length]).join('');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');
}

function defaultsFor(t: TemplateSpec): Record<string, string> {
  return Object.fromEntries(t.options.map((o) => [o.key, o.default]));
}

// ---------- markup ----------

root.innerHTML = /* html */ `
<header class="hero">
  <div class="hero__inner">
    <div class="hero__brand">
      <span class="logo" aria-hidden="true"><i></i><i></i><i></i><i class="logo__on"></i></span>
      <span class="hero__eyebrow">2D GAME GENERATOR · 开源 2D 游戏底座</span>
    </div>
    <h1>游戏生成器</h1>
    <p class="hero__lede">选玩法、调规则、挑皮肤、起个名字 —— 旁边实时试玩，点一下生成一个单文件 HTML 游戏，双击就能玩。</p>
    <div class="hero__pills">
      <span class="pill">${TEMPLATES.length} 个模板在线</span>
      <span class="pill">${SKINS.length} 套皮肤</span>
      <span class="pill">单文件 · 零依赖 · 可离线</span>
    </div>
  </div>
</header>

<main class="layout">
  <div class="steps">
    <section class="step" aria-labelledby="step1-title">
      <div class="step__head">
        <span class="step__no">01</span>
        <div><h2 id="step1-title">先选一个玩法</h2><p>每个模板 = 一个独立玩法内核 + 一套完整手机 UI；共 <b id="tpl-total">${TEMPLATES.length}</b> 个在线，后面会持续往上加。</p></div>
      </div>
      <div class="tpl-tools">
        <div class="tpl-bar">
          <label class="search" for="tpl-search">
            <span class="search__icon" aria-hidden="true">⌕</span>
            <input id="tpl-search" class="input search__input" type="search" placeholder="搜玩法：推箱入位 / 成语 / 五子棋 / AI …（按 / 聚焦）" autocomplete="off" spellcheck="false" />
            <kbd class="search__kbd" aria-hidden="true">/</kbd>
          </label>
          <div class="tpl-bar__actions">
            <button type="button" class="tpl-act tpl-act--primary" id="tpl-random" title="从当前筛选结果里随机挑一个玩法（快捷键 R）">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>
              <span>随机一个</span>
            </button>
            <button type="button" class="tpl-act" id="tpl-fav-toggle" aria-pressed="false" title="只看我收藏的玩法（快捷键 F）">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.6 9.7l5.8-.8z"/></svg>
              <span>收藏夹</span> <b id="tpl-fav-n">0</b>
            </button>
          </div>
        </div>
        <div id="tpl-cats" class="cats" role="group" aria-label="玩法分类"></div>
        <div class="tpl-meta">
          <span id="tpl-count" class="tpl-count" aria-live="polite">共 ${TEMPLATES.length} 个玩法</span>
          <span class="tpl-keys" aria-hidden="true"><kbd>/</kbd> 搜索 · <kbd>R</kbd> 随机 · <kbd>F</kbd> 收藏</span>
        </div>
      </div>
      <div id="tpl-grid" class="tpl-grid"></div>
      <p id="tpl-empty" class="tpl-empty" hidden>没找到匹配的玩法，换个关键词或切回「全部」试试。</p>
    </section>

    <section class="step" aria-labelledby="step2-title">
      <div class="step__head">
        <span class="step__no">02</span>
        <div><h2 id="step2-title">调一调玩法规则</h2><p>同一个模板，改规则、改数值，就变成另一个游戏。</p></div>
      </div>
      <div id="options" class="options"></div>
    </section>

    <section class="step" aria-labelledby="step3-title">
      <div class="step__head">
        <span class="step__no">03</span>
        <div><h2 id="step3-title">挑一套皮肤</h2><p>作为默认皮肤；玩家进游戏后还能点右上角，在 ${SKINS.length} 套里随便换。</p></div>
      </div>
      <div id="skins" class="skin-grid"></div>
      <div class="accent-row">
        <label class="field field--accent">
          <span class="field__label">品牌主色 <em>可选 · 覆盖当前皮肤的强调色（按钮/高亮）</em></span>
          <span class="accent-pick">
            <input id="in-accent" type="color" value="#f5a623" aria-label="品牌主色取色器" />
            <input id="in-accent-hex" class="input input--mono" type="text" maxlength="7" placeholder="#f5a623" autocomplete="off" spellcheck="false" aria-label="品牌主色十六进制值" />
            <button id="btn-accent-clear" class="mini-btn" type="button">用皮肤原色</button>
          </span>
        </label>
        <p id="accent-hint" class="field-hint" role="status"></p>
      </div>
    </section>

    <section class="step" aria-labelledby="step4-title">
      <div class="step__head">
        <span class="step__no">04</span>
        <div><h2 id="step4-title">给它起个名字</h2><p>只改这里就够了 —— 标题、图标、存档名都会跟着变。</p></div>
      </div>
      <div class="brand-grid">
        <label class="field">
          <span class="field__label">游戏名称</span>
          <input id="in-name" class="input" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="例如：2048" />
        </label>
        <label class="field">
          <span class="field__label">副标题</span>
          <input id="in-tagline" class="input" type="text" maxlength="32" autocomplete="off" spellcheck="false" placeholder="一句话卖点" />
        </label>
        <label class="field field--wide">
          <span class="field__label">应用描述 <em>写进网页描述，可以留空</em></span>
          <input id="in-desc" class="input" type="text" maxlength="90" autocomplete="off" spellcheck="false" placeholder="一句话介绍这个游戏" />
        </label>
        <label class="field field--wide">
          <span class="field__label">存档标识 <em>英文小写 + 连字符，自动生成，可手改；不同标识的存档互不打扰</em></span>
          <input id="in-id" class="input input--mono" type="text" maxlength="40" autocomplete="off" spellcheck="false" />
        </label>
        <label class="field">
          <span class="field__label">导出语言 <em>基础文案字典（未手改的模板名/副标题/描述与选项标签）</em></span>
          <select id="in-lang" class="input">${EXPORT_LANGS.map((l) => `<option value="${l.id}">${l.label}</option>`).join('')}</select>
        </label>
        <div class="field field--wide">
          <span class="field__label">应用图标 / Logo <em>纯本地处理，不上传服务器；PNG / JPG / WebP / SVG，≤ 200KB</em></span>
          <span class="logo-row">
            <input id="in-logo" class="logo-file" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="选择应用图标文件" />
            <span id="logo-preview" class="logo-preview" hidden><img id="logo-img" alt="应用图标预览" /></span>
            <button id="btn-logo-clear" class="mini-btn" type="button" hidden>移除图标</button>
          </span>
          <p id="logo-hint" class="field-hint" role="status"></p>
        </div>
      </div>
      <p class="field-hint" id="compliance-note">原创与合规提示：请使用原创或已获授权的游戏名称、图标、文案与素材；不要使用他人商标、角色形象、字体或受版权保护的作品，发布前请核对素材授权。</p>
      <p id="form-error" class="form-error" role="alert" hidden></p>
    </section>
  </div>

  <aside class="preview-col" aria-label="实时预览与导出">
    <div class="preview-card">
      <div class="preview-head">
        <span class="preview-title"><i class="live-dot" aria-hidden="true"></i>实时预览<span id="preview-tpl" class="chip"></span></span>
        <span class="preview-tools">
          <button id="btn-refresh" class="mini-btn" type="button" title="重新载入预览">↻ 重开</button>
          <button id="btn-open" class="mini-btn" type="button">新窗口试玩 ↗</button>
        </span>
      </div>
      <div class="phone">
        <iframe id="preview" title="游戏实时预览" sandbox="allow-scripts" loading="lazy"></iframe>
        <div id="preview-error" class="preview-error" hidden></div>
      </div>
      <p class="preview-foot">预览跑在沙盒里，不读写你的浏览器存档；导出后存档正常工作。</p>
    </div>
    <div class="export-card">
      <div class="compliance-ack">
        <label class="compliance-ack__label" for="compliance-ack">
          <input id="compliance-ack" type="checkbox" />
          <span>我已阅读并同意使用条款，确认名称、图标与素材均为原创或已获授权</span>
        </label>
        <button id="btn-terms" class="link-btn" type="button">查看《使用条款与合规声明》</button>
      </div>
      <button id="btn-generate" class="btn btn--primary btn--block" type="button">生成并下载 HTML</button>
      <div class="export-row">
        <button id="btn-config" class="btn btn--ghost" type="button">下载配置 JSON</button>
        <button id="btn-share" class="btn btn--ghost" type="button">复制分享链接</button>
      </div>
      <div class="export-row">
        <button id="btn-import-config" class="btn btn--ghost" type="button">恢复配置 JSON</button>
        <button id="btn-qr" class="btn btn--ghost" type="button" aria-expanded="false">分享二维码</button>
      </div>
      <input id="in-config-file" type="file" accept="application/json,.json" hidden />
      <p id="config-status" class="field-hint" role="status" hidden></p>
      <div id="qr-panel" class="qr-panel" hidden>
        <canvas id="qr-canvas" width="240" height="240" aria-label="当前配置的分享二维码"></canvas>
        <span class="qr-tip">本机生成 · 扫码打开同一套模板/规则/品牌配置</span>
      </div>
      <button id="btn-pwa" class="btn btn--ghost btn--block btn--pwa" type="button">下载 PWA 安装套件（可装到桌面、断网可玩）</button>
      <span id="export-meta" class="export-meta"></span>
      <div id="result" class="result" hidden></div>
    </div>
  </aside>
</main>
<footer class="foot">开源白标底座：改 <code>game.config.json</code> 就能换皮；想上新品，往模板库里加一个模板即可。</footer>
<dialog id="terms-dialog" class="terms-dialog" aria-labelledby="terms-title">
  <div class="terms-dialog__inner">
    <h2 id="terms-title">使用条款与合规声明</h2>
    <div class="terms-dialog__body">
      <p><b>1. 工具性质：</b>本生成器在你的浏览器本地合成单文件 HTML / 配置 JSON / PWA 安装套件，不上传游戏内容，也不提供托管、分发或应用商店上架服务。</p>
      <p><b>2. 发布者责任：</b>游戏名称、副标题、描述、题库、图标及导入素材均由你提供并对外发布。请确保其为原创或已取得合法授权，不得使用他人商标、角色形象、字体、图片、音频或受著作权保护的内容，不得冒充官方或误导用户。</p>
      <p><b>3. 本地图标：</b>应用图标仅在浏览器内读取并用于 favicon / PWA 图标，不会上传服务器；选择图标即表示你确认拥有其著作权或合法授权，请自行留存授权证明。</p>
      <p><b>4. 开源许可：</b>模板运行时遵循仓库根目录 LICENSE 与 THIRD_PARTY_NOTICES.md；你另行加入的第三方字体、音频、图片或题库请先登记来源与许可。</p>
      <p><b>5. 发布前自查：</b>商业上架前请对最终名称完成商标近似检索（如国家知识产权局官方检索）并复核全部素材授权；因自定义名称、图标与内容引发的争议，由发布者依法承担责任。</p>
    </div>
    <form method="dialog" class="terms-dialog__actions">
      <button id="terms-close" class="btn btn--ghost" type="submit">我已了解</button>
    </form>
  </div>
</dialog>
`;

// ---------- elements ----------
const tplGrid = qs<HTMLDivElement>('#tpl-grid');
const tplSearch = qs<HTMLInputElement>('#tpl-search');
const tplCats = qs<HTMLDivElement>('#tpl-cats');
const tplEmpty = qs<HTMLParagraphElement>('#tpl-empty');
const tplCount = qs<HTMLSpanElement>('#tpl-count');
const tplRandomBtn = qs<HTMLButtonElement>('#tpl-random');
const tplFavToggle = qs<HTMLButtonElement>('#tpl-fav-toggle');
const tplFavN = qs<HTMLElement>('#tpl-fav-n');
const optionsEl = qs<HTMLDivElement>('#options');
const skinsEl = qs<HTMLDivElement>('#skins');
const nameInput = qs<HTMLInputElement>('#in-name');
const taglineInput = qs<HTMLInputElement>('#in-tagline');
const descInput = qs<HTMLInputElement>('#in-desc');
const idInput = qs<HTMLInputElement>('#in-id');
const langSelect = qs<HTMLSelectElement>('#in-lang');
const accentInput = qs<HTMLInputElement>('#in-accent');
const accentHexInput = qs<HTMLInputElement>('#in-accent-hex');
const accentClearBtn = qs<HTMLButtonElement>('#btn-accent-clear');
const accentHint = qs<HTMLParagraphElement>('#accent-hint');
const logoInput = qs<HTMLInputElement>('#in-logo');
const logoPreview = qs<HTMLSpanElement>('#logo-preview');
const logoImg = qs<HTMLImageElement>('#logo-img');
const logoClearBtn = qs<HTMLButtonElement>('#btn-logo-clear');
const logoHint = qs<HTMLParagraphElement>('#logo-hint');
const importConfigBtn = qs<HTMLButtonElement>('#btn-import-config');
const importConfigInput = qs<HTMLInputElement>('#in-config-file');
const qrBtn = qs<HTMLButtonElement>('#btn-qr');
const qrPanel = qs<HTMLDivElement>('#qr-panel');
const qrCanvas = qs<HTMLCanvasElement>('#qr-canvas');
const configStatus = qs<HTMLParagraphElement>('#config-status');
const formError = qs<HTMLParagraphElement>('#form-error');
const previewFrame = qs<HTMLIFrameElement>('#preview');
const previewError = qs<HTMLDivElement>('#preview-error');
const previewTplChip = qs<HTMLSpanElement>('#preview-tpl');
const exportMeta = qs<HTMLSpanElement>('#export-meta');
const resultEl = qs<HTMLDivElement>('#result');
const complianceAck = qs<HTMLInputElement>('#compliance-ack');
const termsDialog = qs<HTMLDialogElement>('#terms-dialog');
const termsBtn = qs<HTMLButtonElement>('#btn-terms');
const generateBtn = qs<HTMLButtonElement>('#btn-generate');
const configBtn = qs<HTMLButtonElement>('#btn-config');
const shareBtn = qs<HTMLButtonElement>('#btn-share');
const pwaBtn = qs<HTMLButtonElement>('#btn-pwa');
const refreshBtn = qs<HTMLButtonElement>('#btn-refresh');
const openBtn = qs<HTMLButtonElement>('#btn-open');

// ---------- state ----------
const firstTpl = TEMPLATES[0] as TemplateSpec;
const studio: StudioState = {
  templateId: firstTpl.id,
  answers: defaultsFor(firstTpl),
  name: firstTpl.defName,
  tagline: firstTpl.defTagline,
  desc: firstTpl.defDescription,
  id: '',
  suffix: randomSuffix(),
  nameTouched: false,
  taglineTouched: false,
  descTouched: false,
  idTouched: false,
  skin: 'cream',
  customAccent: null,
  logoDataUrl: null,
  lang: 'zh',
  query: '',
  category: 'all',
  favOnly: false,
};

function suggestId(): string {
  const suffix = `-${studio.suffix}`;
  const currentBase = studio.id.endsWith(suffix) ? studio.id.slice(0, -suffix.length) : '';
  const fallbackBase = studio.templateId === '2048' ? 'my-2048' : `my-${studio.templateId}`;
  const slug = studio.nameTouched ? slugify(studio.name) : '';
  // A pure-Chinese name has no latin slug — keep the last meaningful base instead of resetting.
  let base = slug || currentBase || fallbackBase;
  if (!/^[a-z]/.test(base)) base = `g-${base}`;
  base = base.slice(0, 30).replace(/-+$/g, '');
  return `${base}${suffix}`;
}
studio.id = suggestId();

function currentTemplate(): TemplateSpec {
  return templateById(studio.templateId);
}

function chipName(t: TemplateSpec): string {
  return studio.lang === 'en' ? templateCopyFor(t, 'en').name : t.name;
}

function currentLook(): SkinLook {
  const skin: SkinSpec = SKINS.find((s) => s.id === studio.skin) ?? (SKINS[0] as SkinSpec);
  const base: SkinLook = { bg: skin.bg, accent: skin.accent, ink: skin.ink, dark: skin.dark };
  if (!studio.customAccent) return base;
  const style = deriveBrandStyle(studio.customAccent, skin.bg);
  if (!style) return base;
  return {
    ...base,
    accent: style.accent,
    ink: style.accentInk,
    accentStrong: style.accentStrong,
    accentSoft: style.accentSoft,
    customAccent: true,
  };
}

function currentAccentStyle(): BrandColorStyle | null {
  if (!studio.customAccent) return null;
  const skin: SkinSpec = SKINS.find((s) => s.id === studio.skin) ?? (SKINS[0] as SkinSpec);
  return deriveBrandStyle(studio.customAccent, skin.bg);
}

function renderAccent(): void {
  const skin: SkinSpec = SKINS.find((s) => s.id === studio.skin) ?? (SKINS[0] as SkinSpec);
  const style = currentAccentStyle();
  if (!style) {
    accentInput.value = normalizeHex(skin.accent) ?? '#f5a623';
    accentHexInput.value = '';
    accentHint.textContent = `正在使用「${skin.name}」皮肤原色 ${skin.accent}`;
    accentHint.classList.remove('is-warn');
    return;
  }
  accentInput.value = style.accent;
  accentHexInput.value = style.accent;
  accentHint.textContent = accentHintText(style);
  accentHint.classList.toggle('is-warn', style.lowContrast);
}

function renderLogo(): void {
  const has = isAllowedLogoDataUrl(studio.logoDataUrl);
  logoPreview.hidden = !has;
  logoClearBtn.hidden = !has;
  if (has && studio.logoDataUrl) logoImg.src = studio.logoDataUrl;
  else logoImg.removeAttribute('src');
  logoHint.textContent = has
    ? '已使用本地上传图标（仅保存在当前页面与导出文件里，不上传服务器）'
    : '不上传服务器；未上传时使用名称首字 + 皮肤主色自动生成图标';
}

function accentHintText(style: BrandColorStyle): string {
  return (
    `主色 ${style.accent} · 与文字对比 ${style.contrastInk}:1 · 与底色对比 ${style.contrastBg}:1` +
    (style.lowContrast ? ' · 对比度偏低，建议调深或调浅' : '')
  );
}

function applyAccentFromHexInput(norm: string): void {
  studio.customAccent = norm;
  accentInput.value = norm;
  const style = currentAccentStyle();
  if (!style) return;
  accentHint.textContent = accentHintText(style);
  accentHint.classList.toggle('is-warn', style.lowContrast);
  schedulePreview(140);
}

function setCustomAccent(value: string | null): void {
  studio.customAccent = value ? normalizeHex(value) : null;
  renderAccent();
  schedulePreview(140);
}

function syncConfigStatus(text: string, isError = false): void {
  configStatus.hidden = !text;
  configStatus.textContent = text;
  configStatus.classList.toggle('is-error', isError);
}

// ---------- rendering: templates ----------

const WHACK_ART_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <circle cx="19" cy="34" r="11" fill="#8a5a36"/><circle cx="81" cy="34" r="11" fill="#8a5a36"/>
  <path d="M12 60c0-25 17-43 38-43s38 18 38 43c0 23-15 36-38 36S12 83 12 60z" fill="#a06c42"/>
  <ellipse cx="50" cy="64" rx="27" ry="23" fill="#e7c19b"/>
  <ellipse cx="36" cy="49" rx="5.2" ry="6.2" fill="#2a1a12"/><ellipse cx="64" cy="49" rx="5.2" ry="6.2" fill="#2a1a12"/>
  <circle cx="34.2" cy="47" r="1.9" fill="#fff"/><circle cx="62.2" cy="47" r="1.9" fill="#fff"/>
  <ellipse cx="50" cy="61" rx="8" ry="5.6" fill="#3a2318"/>
  <path d="M44.5 69h11v5.5a5.5 5.5 0 0 1-11 0z" fill="#fffdf8"/>
  <ellipse cx="23" cy="66" rx="6.5" ry="4.2" fill="#f4a7a1" opacity=".55"/><ellipse cx="77" cy="66" rx="6.5" ry="4.2" fill="#f4a7a1" opacity=".55"/>
</svg>`;

function templateArt(id: TemplateId): string {
  if (id === '2048') {
    return `<span class="tpl__art tpl__art--2048" aria-hidden="true"><i class="t2">2</i><i class="t4">4</i><i class="t8">8</i><i class="t16">16</i></span>`;
  }
  if (id === 'whack') {
    return `<span class="tpl__art tpl__art--whack" aria-hidden="true"><i class="wa-pit wa-pit--1"></i><i class="wa-pit wa-pit--2"></i><i class="wa-pit wa-pit--3"></i>${WHACK_ART_SVG}</span>`;
  }
  const t = templateById(id);
  return `<span class="tpl__art tpl__art--generic" style="--art-a:${t.toneA};--art-b:${t.toneB}" aria-hidden="true"><b>${t.glyph}</b></span>`;
}

const FAV_STORE_KEY = 'studio:favs:v1';

function loadFavs(): TemplateId[] {
  try {
    const raw = JSON.parse(localStorage.getItem(FAV_STORE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    return raw.filter((x): x is TemplateId => {
      if (typeof x !== 'string' || seen.has(x) || !TEMPLATES.some((t) => t.id === x)) return false;
      seen.add(x);
      return true;
    });
  } catch {
    return [];
  }
}

function saveFavs(): void {
  try {
    localStorage.setItem(FAV_STORE_KEY, JSON.stringify(favs));
  } catch {
    /* storage unavailable (private mode) — favourites stay in memory */
  }
}

let favs: TemplateId[] = loadFavs();
const FAV_STAR_PATH = 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.6 9.7l5.8-.8z';

function matchesFilter(t: TemplateSpec): boolean {
  if (studio.favOnly && !favs.includes(t.id)) return false;
  if (studio.category !== 'all' && TEMPLATE_CATEGORY[t.id] !== studio.category) return false;
  const q = studio.query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [t.name, t.summary, t.badge, t.kernel, t.id, ...t.features, ...TEMPLATE_KEYWORDS[t.id]]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((part) => haystack.includes(part));
}

function renderCats(): void {
  const counts = new Map<string, number>();
  for (const t of TEMPLATES) {
    const cat = TEMPLATE_CATEGORY[t.id] ?? 'casual';
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  tplCats.innerHTML = CATEGORIES.map((c) => {
    const active = !studio.favOnly && studio.category === c.id;
    const n = c.id === 'all' ? TEMPLATES.length : (counts.get(c.id) ?? 0);
    return `<button type="button" class="cat${active ? ' is-active' : ''}" data-cat="${c.id}" aria-pressed="${active}">${c.label}<span class="cat__n" aria-hidden="true">${n}</span></button>`;
  }).join('');
}

function syncFavControls(): void {
  tplFavN.textContent = String(favs.length);
  tplFavToggle.classList.toggle('is-active', studio.favOnly);
  tplFavToggle.setAttribute('aria-pressed', String(studio.favOnly));
}

function renderTemplates(): void {
  const visible = TEMPLATES.filter(matchesFilter);
  const cards = visible
    .map((t) => {
      const active = t.id === studio.templateId;
      const fav = favs.includes(t.id);
      return `<div class="tpl-cell${active ? ' is-active' : ''}">
      <button type="button" class="tpl${active ? ' is-active' : ''}" data-tpl="${t.id}" aria-pressed="${active}">
      ${templateArt(t.id)}
      <span class="tpl__head"><span class="tpl__name">${t.name}</span><span class="tpl__badge">${t.badge}</span></span>
      <span class="tpl__summary">${t.summary}</span>
      <span class="tpl__feats">${t.features.map((f) => `<span>${f}</span>`).join('')}</span>
    </button>
      <button type="button" class="tpl__fav${fav ? ' is-fav' : ''}" data-fav="${t.id}" aria-pressed="${fav}" aria-label="${fav ? '取消收藏' : '收藏'} ${t.name}" title="${fav ? '取消收藏' : '收藏这个玩法'}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FAV_STAR_PATH}"/></svg>
        <span class="tpl__fav-text">${fav ? '已收藏' : '收藏'}</span>
      </button>
    </div>`;
    })
    .join('');

  const soon = UPCOMING.map(
    (u) => `<div class="tpl tpl--soon" aria-disabled="true">
      <span class="tpl__soon-plus" aria-hidden="true">＋</span>
      <span class="tpl__soon-name">${u.name}</span>
      <span class="tpl__soon-note">${u.note} · ${u.badge}</span>
    </div>`,
  ).join('');

  tplGrid.innerHTML =
    visible.length > 0
      ? `<div class="tpl-main">${cards}</div>
    <div class="tpl-soon"><span class="tpl-soon__label">模板在路上</span><div class="tpl-soon__items">${soon}</div></div>`
      : '';
  tplEmpty.hidden = visible.length > 0;
  tplCount.textContent =
    visible.length === TEMPLATES.length
      ? `共 ${TEMPLATES.length} 个玩法`
      : `显示 ${visible.length} / ${TEMPLATES.length} 个玩法${studio.favOnly ? ' · 仅收藏' : ''}`;
  if (visible.length === 0) {
    const msg =
      studio.favOnly && favs.length === 0
        ? '收藏夹还是空的：点玩法卡片右下角的「收藏」把常用的模板收进来。'
        : studio.favOnly
          ? '收藏的玩法里没有匹配当前关键词的，换个关键词或重置筛选试试。'
          : '没找到匹配的玩法，换个关键词或切回「全部」试试。';
    tplEmpty.innerHTML = `${msg} <button type="button" class="tpl-empty__reset" id="tpl-reset">重置筛选</button>`;
  }
  renderCats();
  syncFavControls();
}

// ---------- rendering: options ----------

function renderOptions(): void {
  const t = currentTemplate();
  optionsEl.innerHTML = t.options
    .map((o) => {
      const selected = studio.answers[o.key] ?? o.default;
      const optLabel = optionLabelFor(o.key, o.label, studio.lang);
      const items = o.choices
        .map(
          (c) => `<button type="button" class="seg__item${c.value === selected ? ' is-active' : ''}" role="radio" aria-checked="${c.value === selected}" data-value="${c.value}">
            <b>${choiceLabelFor(c.label, studio.lang)}</b>${c.note ? `<span>${c.note}</span>` : ''}
          </button>`,
        )
        .join('');
      return `<div class="field"><div class="field__label">${optLabel}</div><div class="seg" role="radiogroup" aria-label="${optLabel}" data-key="${o.key}">${items}</div></div>`;
    })
    .join('');
}

// ---------- rendering: skins ----------

function renderSkins(): void {
  skinsEl.innerHTML = SKINS.map((s) => {
    const active = s.id === studio.skin;
    return `<button type="button" class="skin${active ? ' is-active' : ''}" data-skin="${s.id}" aria-pressed="${active}" title="${s.name} · ${s.mood}" style="--s-bg:${s.bg};--s-accent:${s.accent};--s-ink:${s.ink};--s-board:${s.board}">
      <span class="skin__swatch" aria-hidden="true">
        <i style="background:var(--s-board)"></i>
        <i style="background:color-mix(in srgb, var(--s-board) 58%, var(--s-bg))"></i>
        <i style="background:var(--s-accent);color:var(--s-ink)">8</i>
      </span>
      <span class="skin__name">${s.name}<em>${s.mood}</em></span>
    </button>`;
  }).join('');
}

// ---------- validation & config ----------

function validationError(): string | null {
  if (!studio.name.trim()) return '给游戏起个名字吧。';
  if (studio.name.trim().length > 20) return '游戏名称最多 20 个字。';
  if (studio.tagline.trim().length > 32) return '副标题最多 32 个字。';
  if (studio.desc.trim().length > 90) return '应用描述最多 90 个字。';
  if (!ID_RE.test(studio.id) || studio.id.length > 40) {
    return '存档标识要用英文小写、数字和连字符，并以字母开头（例如 my-2048）。';
  }
  return null;
}

function refreshValidation(): boolean {
  const error = validationError();
  const acked = complianceAck.checked;
  formError.hidden = !error;
  formError.textContent = error ?? '';
  generateBtn.disabled = Boolean(error) || !acked;
  configBtn.disabled = Boolean(error) || !acked;
  pwaBtn.disabled = Boolean(error) || !acked;
  exportMeta.textContent = acked ? `导出：${studio.id || '—'}.html` : '导出前请勾选合规确认';
  return !error;
}

function exportAllowed(): boolean {
  if (complianceAck.checked) return true;
  complianceAck.focus();
  return false;
}

function buildRuntimeConfig(): RuntimeConfig {
  const t = currentTemplate();
  const themeColors: Record<string, string> = {};
  for (const s of SKINS) themeColors[s.id] = THEME_COLORS[s.id];
  return {
    brand: {
      id: studio.id,
      name: studio.name.trim(),
      tagline: studio.tagline.trim(),
      description: studio.desc.trim(),
      defaultTheme: studio.skin,
      themeColors,
      storagePrefix: 'games:',
    },
    game: t.toGameConfig(studio.answers),
    ...(isAllowedLogoDataUrl(studio.logoDataUrl) ? { logoDataUrl: studio.logoDataUrl } : {}),
    ...(studio.lang === 'en' ? { htmlLang: 'en' as const } : {}),
  };
}

function syncBrandInputs(): void {
  nameInput.value = studio.name;
  taglineInput.value = studio.tagline;
  descInput.value = studio.desc;
  idInput.value = studio.id;
}

// ---------- share links (state <-> #c=<base64url JSON>) ----------

interface SharePayload {
  v?: number;
  t?: string;
  a?: Record<string, unknown>;
  n?: string;
  g?: string;
  d?: string;
  i?: string;
  s?: string;
  /** Studio 2.0: custom accent / search query / category / UI language. */
  c?: string;
  q?: string;
  k?: string;
  l?: string;
}

const HASH_RE = /^#c=([A-Za-z0-9_-]+)$/;
let hashTimer: number | undefined;
let lastHash = '';

function encodeShare(): string | null {
  try {
    const t = currentTemplate();
    const answers: Record<string, string> = {};
    for (const o of t.options) answers[o.key] = studio.answers[o.key] ?? o.default;
    const payload = {
      v: 2,
      t: studio.templateId,
      a: answers,
      n: studio.name,
      g: studio.tagline,
      d: studio.desc,
      i: studio.id,
      s: studio.skin,
      c: studio.customAccent ?? '',
      q: studio.query,
      k: studio.category,
      l: studio.lang,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  } catch {
    return null;
  }
}

function readShareFromLocation(): SharePayload | null {
  const match = HASH_RE.exec(location.hash);
  if (!match?.[1]) return null;
  try {
    const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === 'object' ? (parsed as SharePayload) : null;
  } catch {
    return null;
  }
}

function syncHash(immediate = false): void {
  window.clearTimeout(hashTimer);
  const write = (): void => {
    const code = encodeShare();
    if (!code) return;
    const hash = `#c=${code}`;
    if (hash === lastHash) return;
    lastHash = hash;
    try {
      history.replaceState(null, '', hash);
    } catch {
      /* file:// or sandboxed contexts may refuse history updates */
    }
  };
  if (immediate) write();
  else hashTimer = window.setTimeout(write, 260);
}

function applyShare(payload: SharePayload): boolean {
  const t = TEMPLATES.find((x) => x.id === payload.t);
  if (!t) return false;
  studio.templateId = t.id;
  studio.answers = defaultsFor(t);
  if (payload.a && typeof payload.a === 'object') {
    for (const o of t.options) {
      const v = payload.a[o.key];
      if (typeof v === 'string' && o.choices.some((c) => c.value === v)) studio.answers[o.key] = v;
    }
  }
  studio.lang = payload.l === 'en' ? 'en' : 'zh';
  const copy = templateCopyFor(t, studio.lang);
  if (typeof payload.n === 'string' && payload.n.trim()) {
    studio.name = payload.n.trim().slice(0, 20);
    studio.nameTouched = true;
  } else {
    studio.name = copy.name;
    studio.nameTouched = false;
  }
  if (typeof payload.g === 'string') {
    studio.tagline = payload.g.slice(0, 32);
    studio.taglineTouched = studio.tagline.trim().length > 0;
    if (!studio.taglineTouched) studio.tagline = copy.tagline;
  } else {
    studio.tagline = copy.tagline;
    studio.taglineTouched = false;
  }
  if (typeof payload.d === 'string') {
    studio.desc = payload.d.slice(0, 90);
    studio.descTouched = studio.desc.trim().length > 0;
    if (!studio.descTouched) studio.desc = copy.description;
  } else {
    studio.desc = copy.description;
    studio.descTouched = false;
  }
  if (typeof payload.i === 'string' && ID_RE.test(payload.i) && payload.i.length <= 40) {
    studio.id = payload.i;
    studio.idTouched = true;
  } else {
    studio.idTouched = false;
    studio.suffix = randomSuffix();
    studio.id = '';
    studio.id = suggestId();
  }
  const skin = SKINS.find((s) => s.id === payload.s);
  if (skin) studio.skin = skin.id;
  studio.customAccent = typeof payload.c === 'string' && payload.c ? normalizeHex(payload.c) : null;
  studio.query = typeof payload.q === 'string' ? payload.q.slice(0, 60) : '';
  const cat = typeof payload.k === 'string' ? payload.k : 'all';
  studio.category = CATEGORIES.some((c) => c.id === cat) ? (cat as TemplateCategory | 'all') : 'all';
  studio.favOnly = false;
  tplSearch.value = studio.query;
  langSelect.value = studio.lang;
  renderTemplates();
  renderOptions();
  renderSkins();
  renderAccent();
  renderLogo();
  syncBrandInputs();
  refreshValidation();
  previewTplChip.textContent = chipName(t);
  return true;
}

async function copyShareLink(): Promise<void> {
  syncHash(true);
  const url = `${location.href.split('#')[0] ?? location.href}${location.hash}`;
  let ok = false;
  try {
    await navigator.clipboard.writeText(url);
    ok = true;
  } catch {
    ok = false;
  }
  if (!ok) {
    const area = document.createElement('textarea');
    area.value = url;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
  }
  shareBtn.textContent = ok ? '已复制分享链接 ✓' : '复制失败，请手动复制地址栏';
  shareBtn.dataset.state = ok ? 'ok' : 'fail';
  window.setTimeout(() => {
    shareBtn.textContent = '复制分享链接';
    delete shareBtn.dataset.state;
  }, 1800);
}

// ---------- preview ----------

const runtimeCache = new Map<TemplateId, string>();
let previewSeq = 0;
let previewTimer: number | undefined;
let lastHtml = '';

async function fetchRuntime(t: TemplateSpec): Promise<string> {
  const cached = runtimeCache.get(t.id);
  if (cached) return cached;
  const url = new URL(`runtimes/${t.runtime}`, document.baseURI).href;
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`找不到模板运行时 runtimes/${t.runtime}。请先在项目根目录运行 npm run build:runtimes，然后刷新本页。`);
  }
  const text = await res.text();
  runtimeCache.set(t.id, text);
  return text;
}

function showPreviewError(message: string): void {
  previewError.hidden = false;
  previewError.textContent = message;
}

function hidePreviewError(): void {
  previewError.hidden = true;
  previewError.textContent = '';
}

async function refreshPreview(): Promise<void> {
  const seq = ++previewSeq;
  if (!refreshValidation()) return;
  const t = currentTemplate();
  try {
    const runtime = await fetchRuntime(t);
    if (seq !== previewSeq) return;
    const cfg = buildRuntimeConfig();
    const html = composeGameHtml(cfg, runtime, currentLook());
    lastHtml = html;
    hidePreviewError();
    previewFrame.srcdoc = html;
    previewTplChip.textContent = t.name;
  } catch (error) {
    if (seq !== previewSeq) return;
    showPreviewError(error instanceof Error ? error.message : String(error));
  }
}

function schedulePreview(delay = 360): void {
  resultEl.hidden = true;
  syncHash();
  window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(() => void refreshPreview(), delay);
}

function reloadPreview(): void {
  if (!lastHtml) {
    void refreshPreview();
    return;
  }
  previewFrame.srcdoc = '<!doctype html><html><body style="margin:0;background:#f6f2ea"></body></html>';
  window.setTimeout(() => {
    previewFrame.srcdoc = lastHtml;
  }, 60);
}

function openInNewTab(): void {
  if (!lastHtml) return;
  const url = URL.createObjectURL(new Blob([lastHtml], { type: 'text/html' }));
  const win = window.open(url, '_blank');
  if (!win) triggerDownload(`${studio.id}.html`, lastHtml, 'text/html;charset=utf-8');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ---------- export ----------

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function triggerDownload(filename: string, content: string, mime: string): void {
  triggerBlobDownload(filename, new Blob([content], { type: mime }));
}

function showBanner(titleText: string, metaText: string): void {
  resultEl.hidden = false;
  resultEl.replaceChildren();
  const icon = document.createElement('span');
  icon.className = 'result__icon';
  icon.textContent = '✓';
  const body = document.createElement('div');
  body.className = 'result__body';
  const title = document.createElement('b');
  title.textContent = titleText;
  const meta = document.createElement('span');
  meta.textContent = metaText;
  body.append(title, meta);
  resultEl.append(icon, body);
}

function showResult(cfg: RuntimeConfig, html: string): void {
  const t = currentTemplate();
  const skin = SKINS.find((s) => s.id === cfg.brand.defaultTheme);
  const kb = Math.max(1, Math.round(new Blob([html]).size / 1024));
  showBanner(
    `已生成 ${cfg.brand.id}.html`,
    `${t.name} · ${skin?.name ?? ''}皮肤 · ${kb} KB · 双击打开就能玩，也能直接丢到任意静态托管`,
  );
}

function showPwaResult(cfg: RuntimeConfig, zipBytes: number): void {
  const kb = Math.max(1, Math.round(zipBytes / 1024));
  showBanner(
    `已生成 ${cfg.brand.id}-pwa.zip`,
    `PWA 安装套件 · ${kb} KB · 含 index.html / manifest / sw.js / 192·512 图标 · 解压部署到 HTTPS 或 localhost 即可安装、离线玩`,
  );
}

let pwaing = false;

async function handleDownloadPwa(): Promise<void> {
  if (pwaing || !refreshValidation() || !exportAllowed()) return;
  pwaing = true;
  const label = pwaBtn.textContent;
  pwaBtn.disabled = true;
  pwaBtn.textContent = '正在打包 PWA…';
  const t = currentTemplate();
  try {
    previewSeq++;
    const runtime = await fetchRuntime(t);
    const cfg = buildRuntimeConfig();
    const look = currentLook();
    const glyph = Array.from(cfg.brand.name.trim())[0] ?? 'G';
    const icons: PwaIcon[] = [];
    const logo = isAllowedLogoDataUrl(studio.logoDataUrl) ? studio.logoDataUrl : undefined;
    for (const size of [192, 512]) {
      icons.push({ size, png: await renderPwaIconPng(glyph, look, size, logo) });
    }
    const zip = buildPwaZip(cfg, runtime, look, icons);
    triggerBlobDownload(`${cfg.brand.id}-pwa.zip`, new Blob([new Uint8Array(zip)], { type: 'application/zip' }));
    showPwaResult(cfg, zip.byteLength);
  } catch (error) {
    showPreviewError(error instanceof Error ? error.message : String(error));
  } finally {
    pwaing = false;
    pwaBtn.textContent = label ?? '下载 PWA 安装套件';
    refreshValidation();
  }
}

let generating = false;

async function handleGenerate(): Promise<void> {
  if (generating || !refreshValidation() || !exportAllowed()) return;
  generating = true;
  const label = generateBtn.textContent;
  generateBtn.disabled = true;
  generateBtn.textContent = '正在打包…';
  const t = currentTemplate();
  try {
    previewSeq++;
    const runtime = await fetchRuntime(t);
    const cfg = buildRuntimeConfig();
    const html = composeGameHtml(cfg, runtime, currentLook());
    // Generating is not a reason to restart a round the user may be playing in the preview.
    if (lastHtml !== html) {
      lastHtml = html;
      hidePreviewError();
      previewFrame.srcdoc = html;
    }
    triggerDownload(`${cfg.brand.id}.html`, html, 'text/html;charset=utf-8');
    showResult(cfg, html);
  } catch (error) {
    showPreviewError(error instanceof Error ? error.message : String(error));
  } finally {
    generating = false;
    generateBtn.textContent = label ?? '生成并下载 HTML';
    refreshValidation();
  }
}

function handleDownloadConfig(): void {
  if (!refreshValidation() || !exportAllowed()) return;
  const cfg = buildRuntimeConfig();
  const exported = {
    schema: 2,
    ...cfg,
    studio: {
      templateId: studio.templateId,
      answers: { ...studio.answers },
      skin: studio.skin,
      customAccent: studio.customAccent,
      lang: studio.lang,
      query: studio.query,
      category: studio.category,
    },
  };
  triggerDownload(`${cfg.brand.id}.config.json`, `${JSON.stringify(exported, null, 2)}\n`, 'application/json;charset=utf-8');
}

/** Restore a previously exported Studio config JSON (with studio snapshot). Returns an error message or null. */
function applyImportedConfig(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return '配置文件内容不是 JSON 对象';
  const obj = raw as { brand?: unknown; studio?: unknown; logoDataUrl?: unknown };
  const st = obj.studio && typeof obj.studio === 'object' ? (obj.studio as Record<string, unknown>) : null;
  if (!st) return '缺少 studio 快照：请使用本生成器「下载配置 JSON」导出的文件';
  const t = TEMPLATES.find((x) => x.id === st.templateId);
  if (!t) return '配置 JSON 中的模板不存在或已被移除';
  const brand = obj.brand && typeof obj.brand === 'object' ? (obj.brand as Record<string, unknown>) : null;
  if (!brand) return '配置 JSON 缺少 brand 品牌配置';

  const rawId = typeof brand.id === 'string' ? brand.id.trim().toLowerCase() : '';
  if (!ID_RE.test(rawId) || rawId.length > 40) return '配置 JSON 中的存档标识不合法（需英文小写/数字/连字符）';
  const rawTheme = typeof brand.defaultTheme === 'string' ? brand.defaultTheme : '';
  const skin = SKINS.find((s) => s.id === (typeof st.skin === 'string' ? st.skin : rawTheme));
  if (!skin) return '配置 JSON 中的皮肤不在可选范围内';
  if (st.customAccent !== null && st.customAccent !== undefined && typeof st.customAccent === 'string' && st.customAccent.trim() !== '') {
    if (!normalizeHex(st.customAccent)) return '配置 JSON 中的品牌主色不是合法十六进制颜色';
  }
  if (obj.logoDataUrl !== null && obj.logoDataUrl !== undefined && !isAllowedLogoDataUrl(obj.logoDataUrl)) {
    return '配置 JSON 中的图标数据不合法（仅支持 PNG/JPG/WebP/SVG，≤ 200KB）';
  }

  const answers = defaultsFor(t);
  if (st.answers && typeof st.answers === 'object') {
    for (const o of t.options) {
      const v = (st.answers as Record<string, unknown>)[o.key];
      if (typeof v === 'string' && o.choices.some((c) => c.value === v)) answers[o.key] = v;
    }
  }
  studio.templateId = t.id;
  studio.answers = answers;
  studio.skin = skin.id;
  studio.customAccent = typeof st.customAccent === 'string' && st.customAccent.trim() ? normalizeHex(st.customAccent) : null;
  studio.name = typeof brand.name === 'string' && brand.name.trim() ? brand.name.trim().slice(0, 20) : t.defName;
  studio.nameTouched = true;
  studio.tagline = typeof brand.tagline === 'string' ? brand.tagline.slice(0, 32) : t.defTagline;
  studio.taglineTouched = studio.tagline.trim().length > 0;
  if (!studio.taglineTouched) studio.tagline = t.defTagline;
  studio.desc = typeof brand.description === 'string' ? brand.description.slice(0, 90) : t.defDescription;
  studio.descTouched = studio.desc.trim().length > 0;
  if (!studio.descTouched) studio.desc = t.defDescription;
  studio.id = rawId;
  studio.idTouched = true;
  studio.query = typeof st.query === 'string' ? st.query.slice(0, 60) : '';
  const cat = typeof st.category === 'string' ? st.category : 'all';
  studio.category = CATEGORIES.some((c) => c.id === cat) ? (cat as TemplateCategory | 'all') : 'all';
  studio.favOnly = false;
  studio.logoDataUrl = typeof obj.logoDataUrl === 'string' ? obj.logoDataUrl : null;
  studio.lang = st.lang === 'en' ? 'en' : 'zh';
  langSelect.value = studio.lang;

  tplSearch.value = studio.query;
  renderTemplates();
  renderOptions();
  renderSkins();
  renderAccent();
  renderLogo();
  syncBrandInputs();
  refreshValidation();
  previewTplChip.textContent = chipName(t);
  syncHash(true);
  schedulePreview(120);
  return null;
}

function currentShareUrl(): string {
  syncHash(true);
  return `${location.href.split('#')[0] ?? location.href}${location.hash}`;
}

function renderQr(url: string): void {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 4;
  const cell = 4;
  const size = (count + margin * 2) * cell;
  qrCanvas.width = size;
  qrCanvas.height = size;
  const ctx = qrCanvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#111111';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
    }
  }
}

function toggleQrPanel(): void {
  const open = qrPanel.hidden;
  qrPanel.hidden = !open;
  qrBtn.setAttribute('aria-expanded', String(open));
  if (open) renderQr(currentShareUrl());
}

// ---------- template switching ----------

function selectTemplate(id: TemplateId): void {
  if (id === studio.templateId) return;
  const next = templateById(id);
  const copy = templateCopyFor(next, studio.lang);
  // Destroy the previous template runtime inside the preview iframe before switching.
  window.clearTimeout(previewTimer);
  previewSeq++;
  lastHtml = '';
  previewFrame.srcdoc = '<!doctype html><html><head><title>loading</title></head><body></body></html>';
  if (!studio.nameTouched) studio.name = copy.name;
  if (!studio.taglineTouched) studio.tagline = copy.tagline;
  if (!studio.descTouched) studio.desc = copy.description;
  studio.templateId = id;
  studio.answers = defaultsFor(next);
  studio.suffix = randomSuffix();
  studio.idTouched = false;
  studio.id = suggestId();
  renderTemplates();
  renderOptions();
  syncBrandInputs();
  refreshValidation();
  schedulePreview(120);
  previewTplChip.textContent = chipName(next);
}

// ---------- events ----------

tplSearch.addEventListener('input', () => {
  studio.query = tplSearch.value;
  renderTemplates();
});

tplCats.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-cat]') : null;
  if (!btn) return;
  const cat = btn.dataset.cat as TemplateCategory | 'all' | undefined;
  if (!cat) return;
  if (cat === studio.category && !studio.favOnly) return;
  studio.category = cat;
  studio.favOnly = false;
  renderTemplates();
});

tplGrid.addEventListener('click', (event) => {
  const favBtn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-fav]') : null;
  if (favBtn) {
    event.stopPropagation();
    const id = favBtn.dataset.fav as TemplateId | undefined;
    if (!id) return;
    const i = favs.indexOf(id);
    if (i === -1) favs.push(id);
    else favs.splice(i, 1);
    saveFavs();
    renderTemplates();
    return;
  }
  const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-tpl]') : null;
  if (!btn) return;
  const id = btn.dataset.tpl as TemplateId | undefined;
  if (id) selectTemplate(id);
});

tplRandomBtn.addEventListener('click', () => {
  const pool = TEMPLATES.filter(matchesFilter);
  const candidates = pool.length > 1 ? pool.filter((t) => t.id !== studio.templateId) : pool;
  const list = candidates.length > 0 ? candidates : TEMPLATES;
  const pick = list[Math.floor(Math.random() * list.length)] as TemplateSpec;
  if (studio.favOnly && !favs.includes(pick.id)) studio.favOnly = false;
  if (studio.category !== 'all' && TEMPLATE_CATEGORY[pick.id] !== studio.category) studio.category = 'all';
  selectTemplate(pick.id);
  if (pick.id === studio.templateId) renderTemplates();
  const activeCard = tplGrid.querySelector<HTMLElement>(`.tpl[data-tpl="${pick.id}"]`);
  activeCard?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  activeCard?.focus({ preventScroll: true });
});

tplFavToggle.addEventListener('click', () => {
  studio.favOnly = !studio.favOnly;
  renderTemplates();
});

tplEmpty.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('#tpl-reset') : null;
  if (!btn) return;
  studio.query = '';
  studio.category = 'all';
  studio.favOnly = false;
  tplSearch.value = '';
  renderTemplates();
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const typing =
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable || target.closest('dialog[open]') !== null);
  if (event.key === '/' && !typing && document.querySelector('dialog[open]') === null) {
    event.preventDefault();
    tplSearch.focus();
    tplSearch.select();
    return;
  }
  if (event.key === 'Escape' && target === tplSearch && tplSearch.value !== '') {
    studio.query = '';
    tplSearch.value = '';
    renderTemplates();
    return;
  }
  if (!typing && document.querySelector('dialog[open]') === null) {
    const key = event.key.toLowerCase();
    if (key === 'r') {
      event.preventDefault();
      tplRandomBtn.click();
      return;
    }
    if (key === 'f') {
      event.preventDefault();
      tplFavToggle.click();
    }
  }
});

optionsEl.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.seg__item') : null;
  if (!btn) return;
  const seg = btn.closest<HTMLElement>('.seg');
  const key = seg?.dataset.key;
  const value = btn.dataset.value;
  if (!key || value === undefined || studio.answers[key] === value) return;
  studio.answers[key] = value;
  renderOptions();
  schedulePreview(140);
});

skinsEl.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-skin]') : null;
  if (!btn) return;
  const skin = btn.dataset.skin as ThemeName | undefined;
  if (!skin || skin === studio.skin) return;
  studio.skin = skin;
  renderSkins();
  renderAccent();
  schedulePreview(140);
});

langSelect.addEventListener('change', () => {
  const next: ExportLang = langSelect.value === 'en' ? 'en' : 'zh';
  if (next === studio.lang) return;
  studio.lang = next;
  const t = currentTemplate();
  const copy = templateCopyFor(t, next);
  if (!studio.nameTouched) {
    studio.name = copy.name;
    nameInput.value = studio.name;
  }
  if (!studio.taglineTouched) {
    studio.tagline = copy.tagline;
    taglineInput.value = studio.tagline;
  }
  if (!studio.descTouched) {
    studio.desc = copy.description;
    descInput.value = studio.desc;
  }
  renderOptions();
  previewTplChip.textContent = chipName(t);
  refreshValidation();
  schedulePreview(180);
});

accentInput.addEventListener('input', () => {
  studio.customAccent = normalizeHex(accentInput.value);
  renderAccent();
  schedulePreview(140);
});

accentHexInput.addEventListener('input', () => {
  const norm = normalizeHex(accentHexInput.value);
  if (norm) applyAccentFromHexInput(norm);
});

accentHexInput.addEventListener('blur', () => {
  const norm = normalizeHex(accentHexInput.value);
  if (norm) {
    studio.customAccent = norm;
    renderAccent();
    schedulePreview(140);
  } else {
    accentHexInput.value = studio.customAccent ?? '';
  }
});

accentHexInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') accentHexInput.blur();
});

accentClearBtn.addEventListener('click', () => {
  setCustomAccent(null);
});

logoInput.addEventListener('change', () => {
  const file = logoInput.files?.[0];
  if (!file) return;
  if (file.size > 200 * 1024) {
    logoHint.textContent = '图标文件超过 200KB，请压缩后再试';
    logoHint.classList.add('is-warn');
    logoInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const url = typeof reader.result === 'string' ? reader.result : '';
    logoInput.value = '';
    if (!isAllowedLogoDataUrl(url)) {
      logoHint.textContent = '仅支持 PNG / JPG / WebP / SVG 图标文件';
      logoHint.classList.add('is-warn');
      return;
    }
    studio.logoDataUrl = url;
    logoHint.classList.remove('is-warn');
    renderLogo();
    schedulePreview(120);
  };
  reader.onerror = () => {
    logoInput.value = '';
    logoHint.textContent = '读取图标失败，请重试';
    logoHint.classList.add('is-warn');
  };
  reader.readAsDataURL(file);
});

logoClearBtn.addEventListener('click', () => {
  studio.logoDataUrl = null;
  logoInput.value = '';
  logoHint.classList.remove('is-warn');
  renderLogo();
  schedulePreview(120);
});

importConfigBtn.addEventListener('click', () => {
  importConfigInput.value = '';
  importConfigInput.click();
});

importConfigInput.addEventListener('change', () => {
  const file = importConfigInput.files?.[0];
  if (!file) return;
  if (file.size > 1_000_000) {
    syncConfigStatus('配置文件过大（上限 1MB）', true);
    importConfigInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    importConfigInput.value = '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(typeof reader.result === 'string' ? reader.result : '');
    } catch {
      syncConfigStatus('无法解析：配置文件不是合法 JSON', true);
      return;
    }
    const error = applyImportedConfig(parsed);
    if (error) {
      syncConfigStatus(error, true);
      return;
    }
    syncConfigStatus(`已恢复配置：${currentTemplate().name} · ${studio.name}`);
  };
  reader.onerror = () => {
    importConfigInput.value = '';
    syncConfigStatus('读取配置文件失败，请重试', true);
  };
  reader.readAsText(file);
});

qrBtn.addEventListener('click', toggleQrPanel);

nameInput.addEventListener('input', () => {
  studio.name = nameInput.value;
  studio.nameTouched = true;
  if (!studio.idTouched) {
    studio.id = suggestId();
    idInput.value = studio.id;
  }
  refreshValidation();
  schedulePreview(420);
});

taglineInput.addEventListener('input', () => {
  studio.tagline = taglineInput.value;
  studio.taglineTouched = true;
  refreshValidation();
  schedulePreview(420);
});

descInput.addEventListener('input', () => {
  studio.desc = descInput.value;
  studio.descTouched = true;
  refreshValidation();
  schedulePreview(460);
});

idInput.addEventListener('input', () => {
  studio.id = idInput.value.trim().toLowerCase();
  studio.idTouched = true;
  refreshValidation();
  schedulePreview(420);
});
idInput.addEventListener('blur', () => {
  idInput.value = studio.id;
});

refreshBtn.addEventListener('click', reloadPreview);
openBtn.addEventListener('click', openInNewTab);
generateBtn.addEventListener('click', () => void handleGenerate());
configBtn.addEventListener('click', handleDownloadConfig);
shareBtn.addEventListener('click', () => void copyShareLink());
pwaBtn.addEventListener('click', () => void handleDownloadPwa());
complianceAck.addEventListener('change', refreshValidation);
termsBtn.addEventListener('click', () => {
  if (!termsDialog.open) termsDialog.showModal();
});
termsDialog.addEventListener('click', (event) => {
  if (event.target === termsDialog) termsDialog.close();
});
window.addEventListener('hashchange', () => {
  if (location.hash === lastHash) return;
  const payload = readShareFromLocation();
  if (!payload) return;
  if (applyShare(payload)) {
    syncHash(true);
    schedulePreview(100);
  }
});
previewFrame.addEventListener('load', () => {
  previewFrame.dataset.state = previewFrame.srcdoc.length > 64 ? 'ready' : 'blank';
});

// ---------- back to top ----------

const toTopBtn = document.createElement('button');
toTopBtn.type = 'button';
toTopBtn.id = 'to-top';
toTopBtn.className = 'to-top';
toTopBtn.setAttribute('aria-label', '回到顶部');
toTopBtn.title = '回到顶部';
toTopBtn.innerHTML =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
document.body.appendChild(toTopBtn);
function syncToTop(): void {
  const show = window.scrollY > 560;
  toTopBtn.classList.toggle('is-visible', show);
  toTopBtn.tabIndex = show ? 0 : -1;
}
window.addEventListener('scroll', syncToTop, { passive: true });
toTopBtn.addEventListener('click', () => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
});
syncToTop();

// ---------- boot ----------

const initialShare = readShareFromLocation();
if (initialShare) applyShare(initialShare);
renderTemplates();
renderOptions();
renderSkins();
renderAccent();
renderLogo();
syncBrandInputs();
langSelect.value = studio.lang;
refreshValidation();
previewTplChip.textContent = chipName(currentTemplate());
syncHash(true);
void refreshPreview();