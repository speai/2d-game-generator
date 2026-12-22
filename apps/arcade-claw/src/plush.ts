import type { ClawPrizeKind } from '@games/kernel-arcade-claw';

/**
 * Original geometric plush toys for the claw machine. Every plush is drawn from
 * primitive SVG shapes (no external art, bitmap, font or gradient ids), so any
 * number of them can be inlined on the same page without id clashes.
 */

const OUTLINE = '#334155';
const SHADOW = '<ellipse cx="32" cy="58.5" rx="17" ry="3.6" fill="rgba(15,23,42,0.16)"/>';

function eyes(y = 28, dx = 6.5): string {
  return `<circle cx="${32 - dx}" cy="${y}" r="2.4" fill="#1f2937"/><circle cx="${32 + dx}" cy="${y}" r="2.4" fill="#1f2937"/><circle cx="${32 - dx + 0.8}" cy="${y - 0.9}" r="0.85" fill="#fff"/><circle cx="${32 + dx + 0.8}" cy="${y - 0.9}" r="0.85" fill="#fff"/>`;
}

function blush(y = 33): string {
  return `<ellipse cx="20" cy="${y}" rx="2.8" ry="1.9" fill="#fb7185" opacity="0.55"/><ellipse cx="44" cy="${y}" rx="2.8" ry="1.9" fill="#fb7185" opacity="0.55"/>`;
}

function smile(y = 32): string {
  return `<path d="M29 "${y}" q3 3 6 0" fill="none" stroke="#1f2937" stroke-width="1.8" stroke-linecap="round"/>`;
}

function bodyBase(body: string, belly: string, front: string, back = '', noHead = false, outline = OUTLINE): string {
  const arms = `<ellipse cx="15.5" cy="44" rx="5" ry="7" fill="${body}" stroke="${outline}" stroke-width="2.2"/><ellipse cx="48.5" cy="44" rx="5" ry="7" fill="${body}" stroke="${outline}" stroke-width="2.2"/>`;
  const torso = `<ellipse cx="32" cy="45.5" rx="15" ry="13" fill="${body}" stroke="${outline}" stroke-width="2.2"/><ellipse cx="32" cy="47.5" rx="8.5" ry="7.5" fill="${belly}"/>`;
  const head = noHead ? '' : `<circle cx="32" cy="26.5" r="15" fill="${body}" stroke="${outline}" stroke-width="2.2"/>`;
  return `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${SHADOW}${back}${arms}${torso}${head}${front}</svg>`;
}

function bunnySvg(): string {
  const back = `<ellipse cx="23" cy="10" rx="5.2" ry="12" fill="#fff1f2" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(-8 23 10)"/><ellipse cx="41" cy="10" rx="5.2" ry="12" fill="#fff1f2" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(8 41 10)"/><ellipse cx="23" cy="10.5" rx="2.4" ry="7.5" fill="#fda4af" transform="rotate(-8 23 10.5)"/><ellipse cx="41" cy="10.5" rx="2.4" ry="7.5" fill="#fda4af" transform="rotate(8 41 10.5)"/>`;
  const front = `${eyes(28)}${blush(33)}<ellipse cx="32" cy="32.5" rx="2" ry="1.4" fill="#fb7185"/>${smile(33)}<circle cx="44" cy="19" r="3" fill="#f9a8d4"/><circle cx="40.5" cy="19" r="3" fill="#f9a8d4"/><circle cx="42.2" cy="19" r="1.4" fill="#fce7f3"/>`;
  return bodyBase('#fff1f2', '#fecdd3', front, back);
}

function bearSvg(): string {
  const back = `<circle cx="17" cy="17" r="7" fill="#f472b6" stroke="${OUTLINE}" stroke-width="2.2"/><circle cx="47" cy="17" r="7" fill="#f472b6" stroke="${OUTLINE}" stroke-width="2.2"/><circle cx="17" cy="17" r="3.2" fill="#fbcfe8"/><circle cx="47" cy="17" r="3.2" fill="#fbcfe8"/>`;
  const front = `${eyes(28)}${blush(33)}<ellipse cx="32" cy="32.5" rx="7" ry="5.5" fill="#fce7f3"/><ellipse cx="32" cy="31.5" rx="2" ry="1.4" fill="#be185d"/>${smile(33.5)}<path d="M32 13 q-4 -6 -9 -3 q3 6 9 3 q4 -6 9 -3 q-3 6 -9 3z" fill="#22c55e"/><circle cx="29" cy="45" r="1" fill="#be185d"/><circle cx="35" cy="46" r="1" fill="#be185d"/><circle cx="32" cy="42.5" r="1" fill="#be185d"/>`;
  return bodyBase('#f472b6', '#fce7f3', front, back);
}

function catSvg(): string {
  const back = `<path d="M15 22 L19 7 L29 16 Z" fill="#fbbf24" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/><path d="M49 22 L45 7 L35 16 Z" fill="#fbbf24" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/><path d="M19 18 L21 11 L26 16 Z" fill="#fde68a"/><path d="M45 18 L43 11 L38 16 Z" fill="#fde68a"/><path d="M48 50 q10 0 7 -10" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>`;
  const front = `${eyes(28)}${blush(33)}<path d="M29.5 32 q2.5 2.4 5 0" fill="none" stroke="#1f2937" stroke-width="1.8" stroke-linecap="round"/><path d="M30 21 L30.5 24 M32 20.5 L32 24 M34 21 L33.5 24" stroke="#d97706" stroke-width="1.6" stroke-linecap="round"/><path d="M16 28 L21 29 M16 32 L21 32 M48 28 L43 29 M48 32 L43 32" stroke="#b45309" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>`;
  return bodyBase('#fbbf24', '#fef3c7', front, back);
}

function penguinSvg(): string {
  const back = `<ellipse cx="13" cy="43" rx="4.5" ry="9" fill="#14b8a6" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(18 13 43)"/><ellipse cx="51" cy="43" rx="4.5" ry="9" fill="#14b8a6" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(-18 51 43)"/><ellipse cx="24" cy="57" rx="6" ry="3" fill="#fb923c" stroke="${OUTLINE}" stroke-width="2"/><ellipse cx="40" cy="57" rx="6" ry="3" fill="#fb923c" stroke="${OUTLINE}" stroke-width="2"/>`;
  const front = `<ellipse cx="32" cy="41" rx="10.5" ry="12" fill="#f0fdfa"/><ellipse cx="32" cy="27" rx="11" ry="10" fill="#f0fdfa" opacity="0.9"/>${eyes(27, 5.5)}${blush(32)}<path d="M28.5 32 L32 37.5 L35.5 32 Z" fill="#fb923c" stroke="#c2410c" stroke-width="1.4" stroke-linejoin="round"/>`;
  return bodyBase('#5eead4', '#ccfbf1', front, back, false, '#0f766e');
}

function squirrelSvg(): string {
  const back = `<path d="M42 52 Q62 44 54 18 Q52 32 40 34 Q34 40 42 52 Z" fill="#b45309" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/><path d="M49 41 Q55 32 52 24" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/><path d="M16 21 L18 9 L27 16 Z" fill="#d97706" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/><path d="M48 21 L46 9 L37 16 Z" fill="#d97706" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/>`;
  const front = `${eyes(28)}${blush(33)}<ellipse cx="32" cy="32.5" rx="2" ry="1.4" fill="#7c2d12"/>${smile(33)}<ellipse cx="32" cy="46" rx="5" ry="5.8" fill="#92400e" stroke="${OUTLINE}" stroke-width="1.8"/><path d="M32 40.5 q3 -3 5 -1" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round"/>`;
  return bodyBase('#d97706', '#fde68a', front, back);
}

function hedgehogSvg(): string {
  const back = `<path d="M12 30 L6 22 L14 22 L10 14 L19 17 L20 8 L27 14 L32 5 L37 14 L44 8 L45 17 L54 14 L50 22 L58 22 L52 30 Z" fill="#78350f" stroke="${OUTLINE}" stroke-width="2" stroke-linejoin="round"/>`;
  const front = `${eyes(29)}${blush(34)}<ellipse cx="32" cy="33" rx="2.1" ry="1.5" fill="#431407"/>${smile(34)}<path d="M17 17 Q32 2 47 17 Q32 23 17 17 Z" fill="#ef4444" stroke="${OUTLINE}" stroke-width="2" stroke-linejoin="round"/><circle cx="25" cy="14" r="2.1" fill="#fef2f2"/><circle cx="34" cy="11" r="1.6" fill="#fef2f2"/><circle cx="40" cy="15" r="1.9" fill="#fef2f2"/>`;
  return bodyBase('#e7c9a9', '#fff7ed', front, back);
}

function deerSvg(): string {
  const back = `<path d="M24 14 L24 5 M24 9 L18 4 M24 9 L29 3 M40 14 L40 5 M40 9 L46 4 M40 9 L35 3" fill="none" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="15" cy="20" rx="5.5" ry="3.5" fill="#fbbf24" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(-24 15 20)"/><ellipse cx="49" cy="20" rx="5.5" ry="3.5" fill="#fbbf24" stroke="${OUTLINE}" stroke-width="2.2" transform="rotate(24 49 20)"/>`;
  const front = `${eyes(28)}${blush(33)}<ellipse cx="32" cy="33" rx="2.3" ry="1.7" fill="#7c2d12"/>${smile(34)}<circle cx="24" cy="44" r="1.5" fill="#fef3c7"/><circle cx="38" cy="46" r="1.5" fill="#fef3c7"/><circle cx="31" cy="50" r="1.4" fill="#fef3c7"/>`;
  return bodyBase('#fbbf24', '#fef3c7', front, back);
}

function raccoonSvg(): string {
  const back = `<path d="M44 50 Q60 48 58 34 Q52 42 42 42 Z" fill="#94a3b8" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round"/><path d="M47 46 Q54 44 55 39" fill="none" stroke="#475569" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="16" r="6" fill="#94a3b8" stroke="${OUTLINE}" stroke-width="2.2"/><circle cx="46" cy="16" r="6" fill="#94a3b8" stroke="${OUTLINE}" stroke-width="2.2"/>`;
  const front = `<path d="M16.5 25 Q32 20 47.5 25 Q48 34 40 35 Q33 35.5 32 29.5 Q31 35.5 24 35 Q16 34 16.5 25 Z" fill="#334155"/><circle cx="25.5" cy="28" r="2.3" fill="#f8fafc"/><circle cx="38.5" cy="28" r="2.3" fill="#f8fafc"/><circle cx="26" cy="28" r="1.1" fill="#0f172a"/><circle cx="39" cy="28" r="1.1" fill="#0f172a"/><ellipse cx="32" cy="33.5" rx="2.2" ry="1.6" fill="#1f2937"/>${smile(35)}${blush(36)}<ellipse cx="32" cy="46" rx="6" ry="5" fill="#fef3c7" opacity="0.9"/>`;
  return bodyBase('#cbd5e1', '#f1f5f9', front, back);
}

function sealSvg(): string {
  const outline = '#4c1d95';
  const back = `<path d="M46 48 Q58 54 55 40 Q51 47 44 43 Z" fill="#a78bfa" stroke="${outline}" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="12" cy="47" rx="5" ry="3" fill="#c4b5fd" stroke="${outline}" stroke-width="2" transform="rotate(-28 12 47)"/><ellipse cx="52" cy="47" rx="5" ry="3" fill="#c4b5fd" stroke="${outline}" stroke-width="2" transform="rotate(28 52 47)"/>`;
  const front = `<ellipse cx="32" cy="41" rx="18" ry="16" fill="#c4b5fd" stroke="${outline}" stroke-width="2.2"/><ellipse cx="32" cy="45" rx="12" ry="9.5" fill="#ede9fe"/>${eyes(37, 6.5)}${blush(41)}<ellipse cx="32" cy="41.5" rx="2.2" ry="1.6" fill="#5b21b6"/>${smile(42)}<path d="M17 40 L11 38 M17 43 L11 44 M47 40 L53 38 M47 43 L53 44" stroke="#5b21b6" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/><path d="M32 19 L33.8 23 L38 23.5 L34.8 26.2 L35.8 30.4 L32 28.2 L28.2 30.4 L29.2 26.2 L26 23.5 L30.2 23 Z" fill="#fde047" stroke="#b45309" stroke-width="1.1" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${SHADOW}${back}${front}</svg>`;
}

function foxSvg(): string {
  const outline = '#7c2d12';
  const back = `<path d="M42 51 Q63 46 56 22 Q52 34 41 36 Q34 42 42 51 Z" fill="#fb923c" stroke="${outline}" stroke-width="2.2" stroke-linejoin="round"/><path d="M54 30 Q53 27 56 22 Q58 32 53 38 Z" fill="#fff7ed"/><path d="M15 22 L18 7 L29 16 Z" fill="#fb923c" stroke="${outline}" stroke-width="2.2" stroke-linejoin="round"/><path d="M49 22 L46 7 L35 16 Z" fill="#fb923c" stroke="${outline}" stroke-width="2.2" stroke-linejoin="round"/><path d="M19 17 L20.5 12 L25 15.5 Z" fill="#fed7aa"/><path d="M45 17 L43.5 12 L39 15.5 Z" fill="#fed7aa"/>`;
  const front = `<path d="M18 31 Q24 37 32 37 Q40 37 46 31 Q42 42 32 42 Q22 42 18 31 Z" fill="#fff7ed"/>${eyes(27, 6.2)}<ellipse cx="32" cy="33.5" rx="2.2" ry="1.6" fill="#1f2937"/>${smile(35)}<path d="M32 16 q4 3 2 7 q-3 1 -4.5 -3 q1.5 -2 2.5 -4z" fill="#fde047" stroke="#b45309" stroke-width="1.1" stroke-linejoin="round"/>${blush(32)}`;
  return bodyBase('#fb923c', '#fff7ed', front, back, false, outline);
}

function frogSvg(): string {
  const outline = '#0e7490';
  const back = `<ellipse cx="15" cy="51" rx="6" ry="3.5" fill="#22d3ee" stroke="${outline}" stroke-width="2.2"/><ellipse cx="49" cy="51" rx="6" ry="3.5" fill="#22d3ee" stroke="${outline}" stroke-width="2.2"/>`;
  const front = `<ellipse cx="32" cy="43" rx="17" ry="13.5" fill="#22d3ee" stroke="${outline}" stroke-width="2.2"/><ellipse cx="32" cy="47" rx="10" ry="8" fill="#cffafe"/><circle cx="21" cy="20" r="8" fill="#22d3ee" stroke="${outline}" stroke-width="2.2"/><circle cx="43" cy="20" r="8" fill="#22d3ee" stroke="${outline}" stroke-width="2.2"/><circle cx="21" cy="20" r="5" fill="#f8fafc"/><circle cx="43" cy="20" r="5" fill="#f8fafc"/><circle cx="22" cy="20.5" r="2.4" fill="#1f2937"/><circle cx="44" cy="20.5" r="2.4" fill="#1f2937"/><circle cx="22.8" cy="19.6" r="0.8" fill="#fff"/><circle cx="44.8" cy="19.6" r="0.8" fill="#fff"/><path d="M23 36 Q32 42 41 36" fill="none" stroke="#155e75" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="43" r="1.9" fill="#fde047"/><circle cx="48" cy="42" r="1.5" fill="#fde047"/><circle cx="21" cy="49" r="1.3" fill="#a5f3fc"/>`;
  return `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${SHADOW}${back}${front}</svg>`;
}

function whaleSvg(): string {
  const outline = '#1e3a8a';
  const back = `<path d="M50 34 Q60 26 59 16 Q55 22 50 22 Q49 15 43 11 Q48 19 44 26 Z" fill="#60a5fa" stroke="${outline}" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="15" cy="44" rx="6" ry="3.6" fill="#93c5fd" stroke="${outline}" stroke-width="2.2" transform="rotate(-26 15 44)"/>`;
  const front = `<ellipse cx="31" cy="38" rx="21" ry="15.5" fill="#60a5fa" stroke="${outline}" stroke-width="2.2"/><ellipse cx="31" cy="46" rx="16" ry="7" fill="#dbeafe"/><path d="M22 35 Q32 39 42 35" fill="none" stroke="#1e3a8a" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/><circle cx="22" cy="35" r="2.4" fill="#0f172a"/><circle cx="22.8" cy="34.1" r="0.85" fill="#fff"/><path d="M26 40 q4 2.5 8 0" fill="none" stroke="#1e3a8a" stroke-width="1.8" stroke-linecap="round"/><path d="M29 22 q-2 -8 2 -12 M34 22 q3 -8 8 -10" fill="none" stroke="#a7f3d0" stroke-width="2.2" stroke-linecap="round"/><circle cx="26" cy="9" r="1.8" fill="#a7f3d0"/><circle cx="44" cy="10" r="1.5" fill="#a7f3d0"/><circle cx="36" cy="7" r="1.2" fill="#a7f3d0"/><path d="M37 45 L39.2 48 L42.2 48.9 L39.8 51.1 L40.3 54.2 L37 52.5 L33.7 54.2 L34.2 51.1 L31.8 48.9 L34.8 48 Z" fill="#fde047" opacity="0.9" transform="translate(3 -7) scale(0.75)"/>`;
  return `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${SHADOW}${back}${front}</svg>`;
}

const BUILDERS: Record<ClawPrizeKind, () => string> = {
  bunny: bunnySvg,
  bear: bearSvg,
  cat: catSvg,
  penguin: penguinSvg,
  squirrel: squirrelSvg,
  hedgehog: hedgehogSvg,
  deer: deerSvg,
  raccoon: raccoonSvg,
  seal: sealSvg,
  fox: foxSvg,
  frog: frogSvg,
  whale: whaleSvg,
};

const CACHE = new Map<ClawPrizeKind, string>();

export function plushSvg(kind: ClawPrizeKind): string {
  let svg = CACHE.get(kind);
  if (!svg) {
    svg = BUILDERS[kind]();
    CACHE.set(kind, svg);
  }
  return svg;
}