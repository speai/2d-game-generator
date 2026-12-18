import type { WhackKind } from '@games/kernel-whack';

const MOLE_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <circle cx="19" cy="34" r="11" fill="#8a5a36"/><circle cx="81" cy="34" r="11" fill="#8a5a36"/>
  <circle cx="19" cy="34" r="5.5" fill="#d99a8c"/><circle cx="81" cy="34" r="5.5" fill="#d99a8c"/>
  <path d="M12 60c0-25 17-43 38-43s38 18 38 43c0 23-15 36-38 36S12 83 12 60z" fill="#a06c42"/>
  <ellipse cx="50" cy="64" rx="27" ry="23" fill="#e7c19b"/>
  <ellipse cx="36" cy="49" rx="5.2" ry="6.2" fill="#2a1a12"/><ellipse cx="64" cy="49" rx="5.2" ry="6.2" fill="#2a1a12"/>
  <circle cx="34.2" cy="47" r="1.9" fill="#fff"/><circle cx="62.2" cy="47" r="1.9" fill="#fff"/>
  <ellipse cx="50" cy="61" rx="8" ry="5.6" fill="#3a2318"/>
  <ellipse cx="47.2" cy="59.4" rx="2.2" ry="1.2" fill="#7a5442"/>
  <path d="M44.5 69h11v5.5a5.5 5.5 0 0 1-11 0z" fill="#fffdf8"/>
  <ellipse cx="23" cy="66" rx="6.5" ry="4.2" fill="#f4a7a1" opacity=".55"/>
  <ellipse cx="77" cy="66" rx="6.5" ry="4.2" fill="#f4a7a1" opacity=".55"/>
</svg>`;

const GOLD_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <path d="M14 12l2.6 6 6 2.6-6 2.6-2.6 6-2.6-6-6-2.6 6-2.6z" fill="#fff3b0"/>
  <path d="M87 52l2 4.6 4.6 2-4.6 2-2 4.6-2-4.6-4.6-2 4.6-2z" fill="#fff3b0"/>
  <circle cx="19" cy="36" r="11" fill="#e0a52a"/><circle cx="81" cy="36" r="11" fill="#e0a52a"/>
  <circle cx="19" cy="36" r="5.5" fill="#f9b8a8"/><circle cx="81" cy="36" r="5.5" fill="#f9b8a8"/>
  <path d="M12 62c0-25 17-43 38-43s38 18 38 43c0 23-15 36-38 36S12 85 12 62z" fill="#f6c445"/>
  <path d="M22 50c2-14 11-24 24-27" fill="none" stroke="#fff7cc" stroke-width="4" stroke-linecap="round" opacity=".8"/>
  <ellipse cx="50" cy="66" rx="27" ry="23" fill="#fde9a8"/>
  <ellipse cx="36" cy="51" rx="5.2" ry="6.2" fill="#3a2605"/><ellipse cx="64" cy="51" rx="5.2" ry="6.2" fill="#3a2605"/>
  <circle cx="34.2" cy="49" r="1.9" fill="#fff"/><circle cx="62.2" cy="49" r="1.9" fill="#fff"/>
  <ellipse cx="50" cy="63" rx="8" ry="5.6" fill="#9a5b16"/>
  <ellipse cx="47.2" cy="61.4" rx="2.2" ry="1.2" fill="#e7b45c"/>
  <path d="M44.5 71h11v5.5a5.5 5.5 0 0 1-11 0z" fill="#fffdf8"/>
  <ellipse cx="23" cy="68" rx="6.5" ry="4.2" fill="#f472b6" opacity=".4"/>
  <ellipse cx="77" cy="68" rx="6.5" ry="4.2" fill="#f472b6" opacity=".4"/>
</svg>`;

const BOMB_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <path d="M58 32C66 20 76 17 83 20" fill="none" stroke="#7a5230" stroke-width="6" stroke-linecap="round"/>
  <path d="M85 10l3.2 7.6L96 20l-7.8 3.2L85 31l-3.2-7.8L74 20l7.8-2.4z" fill="#fb923c"/>
  <path d="M85 16l1.6 3.6L90 21l-3.4 1.4L85 26l-1.6-3.6L80 21l3.4-1.4z" fill="#fff3b0"/>
  <circle cx="46" cy="61" r="32" fill="#2b3140"/>
  <path d="M22 50a32 32 0 0 1 21-19" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".26"/>
  <path d="M33 57l11 6M59 57l-11 6" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
  <path d="M39 77c4.5-4.5 10.5-4.5 15 0" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
</svg>`;

export const CRITTER_SVG: Record<WhackKind, string> = {
  mole: MOLE_SVG,
  gold: GOLD_SVG,
  bomb: BOMB_SVG,
};

export const CRITTER_LABEL: Record<WhackKind, string> = {
  mole: '地鼠',
  gold: '金色地鼠',
  bomb: '炸弹',
};