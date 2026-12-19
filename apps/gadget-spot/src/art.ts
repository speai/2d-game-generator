// Original geometric SVG scenes for 找不同 — every element is drawn here from scratch
// with plain shapes (no external images, fonts, emoji or third-party artwork).
import type { SpotSceneId } from '@games/kernel-spot';

type Mark = (id: string) => string;

function garden(m: Mark): string {
  // m(id) is non-empty only on the right panel when that candidate is selected.
  const alt = (id: string): boolean => m(id).length > 0;
  return `
  <rect width="360" height="270" fill="#e6f4ff"/>
  <circle cx="322" cy="34" r="34" fill="#ffffff" opacity="0.4"/>
  <path d="M0 198 Q70 176 140 194 T270 188 T360 182 L360 270 L0 270 Z" fill="#bfe3a8"/>
  <path d="M0 224 Q120 210 240 222 T360 214 L360 270 L0 270 Z" fill="#a7d58f"/>

  <!-- tree -->
  <rect x="50" y="154" width="12" height="62" rx="4" fill="#8b5e3c"/>
  <circle cx="56" cy="148" r="28" fill="#4d9f6b"/>
  <circle cx="35" cy="164" r="18" fill="#5bb07a"/>
  <circle cx="77" cy="166" r="18" fill="#3f8f5d"/>
  <circle cx="64" cy="132" r="12" fill="#6cc089" opacity="0.7"/>

  <!-- sun -->
  <g${m('sun')}>
    <circle cx="58" cy="46" r="20" fill="${alt('sun') ? '#fb923c' : '#fbbf24'}"/>
    <circle cx="58" cy="46" r="11" fill="${alt('sun') ? '#fdba74' : '#fde68a'}"/>
  </g>
  <g stroke="#fcd34d" stroke-width="3" stroke-linecap="round" opacity="0.8">
    <line x1="58" y1="16" x2="58" y2="9"/>
    <line x1="86" y1="28" x2="91" y2="23"/>
    <line x1="30" y1="28" x2="25" y2="23"/>
    <line x1="90" y1="50" x2="97" y2="50"/>
    <line x1="26" y1="50" x2="19" y2="50"/>
  </g>

  <!-- cloud -->
  <g${m('cloud')} fill="${alt('cloud') ? '#c7d9ff' : '#ffffff'}">
    <ellipse cx="212" cy="50" rx="18" ry="11"/>
    <ellipse cx="230" cy="41" rx="24" ry="16"/>
    <ellipse cx="250" cy="51" rx="18" ry="10"/>
  </g>

  <!-- birds -->
  <path d="M170 82 q6 -6 12 0 q6 -6 12 0" stroke="#7b8ca3" fill="none" stroke-width="2" stroke-linecap="round"/>

  <!-- kite -->
  <g${m('kite')}>
    <line x1="302" y1="94" x2="290" y2="118" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
    <polygon points="302,48 322,70 302,94 282,70" fill="${alt('kite') ? '#2dd4bf' : '#f472b6'}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
    <line x1="302" y1="48" x2="302" y2="94" stroke="#ffffff" stroke-width="1.5" opacity="0.6"/>
    <line x1="282" y1="70" x2="322" y2="70" stroke="#ffffff" stroke-width="1.5" opacity="0.6"/>
  </g>

  <!-- butterfly -->
  <g${m('butterfly')}>
    <ellipse cx="143" cy="107" rx="10" ry="8" fill="${alt('butterfly') ? '#8b5cf6' : '#f59e0b'}"/>
    <ellipse cx="161" cy="107" rx="10" ry="8" fill="${alt('butterfly') ? '#8b5cf6' : '#f59e0b'}"/>
    <ellipse cx="145" cy="118" rx="7" ry="6" fill="${alt('butterfly') ? '#a78bfa' : '#fbbf24'}"/>
    <ellipse cx="159" cy="118" rx="7" ry="6" fill="${alt('butterfly') ? '#a78bfa' : '#fbbf24'}"/>
    <rect x="150.5" y="103" width="3" height="19" rx="1.5" fill="#3b332b"/>
  </g>

  <!-- bench -->
  <g${m('bench')} fill="${alt('bench') ? '#2563eb' : '#b45309'}">
    <rect x="136" y="176" width="84" height="10" rx="4"/>
    <rect x="128" y="190" width="100" height="12" rx="4"/>
    <rect x="138" y="202" width="9" height="18" rx="3"/>
    <rect x="209" y="202" width="9" height="18" rx="3"/>
  </g>

  <!-- flower -->
  <g${m('flower')}>
    <line x1="250" y1="196" x2="250" y2="224" stroke="#2f855a" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="240" cy="212" rx="8" ry="4" fill="#48a868" transform="rotate(-24 240 212)"/>
    <ellipse cx="260" cy="214" rx="8" ry="4" fill="#48a868" transform="rotate(24 260 214)"/>
    <circle cx="250" cy="179" r="8" fill="${alt('flower') ? '#a78bfa' : '#f472b6'}"/>
    <circle cx="261" cy="186" r="8" fill="${alt('flower') ? '#a78bfa' : '#f472b6'}"/>
    <circle cx="257" cy="199" r="8" fill="${alt('flower') ? '#a78bfa' : '#f472b6'}"/>
    <circle cx="243" cy="199" r="8" fill="${alt('flower') ? '#a78bfa' : '#f472b6'}"/>
    <circle cx="239" cy="186" r="8" fill="${alt('flower') ? '#a78bfa' : '#f472b6'}"/>
    <circle cx="250" cy="190" r="6" fill="#fde047"/>
  </g>

  <!-- ball -->
  <g${m('ball')}>
    <circle cx="316" cy="236" r="14" fill="${alt('ball') ? '#3b82f6' : '#ef4444'}"/>
    <path d="M302 236 Q316 226 330 236" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.8"/>
    <circle cx="310" cy="230" r="3" fill="#ffffff" opacity="0.55"/>
  </g>

  <!-- decorative grass + tiny blooms -->
  <g stroke="#5ea974" stroke-width="2" stroke-linecap="round" opacity="0.8">
    <line x1="24" y1="240" x2="20" y2="230"/>
    <line x1="32" y1="242" x2="34" y2="231"/>
    <line x1="196" y1="244" x2="194" y2="235"/>
    <line x1="204" y1="244" x2="207" y2="236"/>
    <line x1="110" y1="234" x2="112" y2="226"/>
  </g>
  <circle cx="96" cy="242" r="3" fill="#ffffff"/>
  <circle cx="102" cy="246" r="3" fill="#fde68a"/>
  <circle cx="282" cy="248" r="3" fill="#ffffff"/>`;
}

function camp(m: Mark): string {
  const alt = (id: string): boolean => m(id).length > 0;
  return `
  <rect width="360" height="270" fill="#101a33"/>
  <g fill="#e2e8f0" opacity="0.75">
    <circle cx="120" cy="28" r="1.6"/>
    <circle cx="156" cy="58" r="1.4"/>
    <circle cx="270" cy="30" r="1.8"/>
    <circle cx="334" cy="56" r="1.5"/>
    <circle cx="38" cy="98" r="1.4"/>
    <circle cx="244" cy="86" r="1.3"/>
    <circle cx="188" cy="72" r="1.2"/>
    <circle cx="300" cy="82" r="1.5"/>
  </g>

  <!-- moon -->
  <g${m('moon')}>
    <circle cx="58" cy="48" r="22" fill="${alt('moon') ? '#93c5fd' : '#fde68a'}"/>
    <circle cx="50" cy="42" r="5" fill="${alt('moon') ? '#60a5fa' : '#fbbf24'}" opacity="0.65"/>
    <circle cx="66" cy="56" r="3.5" fill="${alt('moon') ? '#60a5fa' : '#fbbf24'}" opacity="0.55"/>
  </g>

  <!-- chosen star -->
  <g${m('star')}>
    <path d="M214 26 L218 38 L230 42 L218 46 L214 58 L210 46 L198 42 L210 38 Z" fill="${alt('star') ? '#fb7185' : '#fef08a'}"/>
  </g>

  <!-- mountains -->
  <path d="M0 192 L70 112 L130 170 L190 104 L260 176 L312 126 L360 170 L360 216 L0 216 Z" fill="#1e293b"/>
  <path d="M70 112 L92 138 L82 142 L70 128 L58 146 L48 140 Z" fill="#334155" opacity="0.8"/>
  <path d="M190 104 L212 132 L200 138 L190 122 L176 140 L166 134 Z" fill="#334155" opacity="0.8"/>
  <path d="M0 204 Q90 196 180 204 T360 200 L360 270 L0 270 Z" fill="#18233f"/>

  <!-- bunting flags -->
  <g${m('flag')}>
    <path d="M118 110 Q160 102 205 100" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
    <polygon points="122,111 137,109 129,124" fill="${alt('flag') ? '#f472b6' : '#facc15'}"/>
    <polygon points="146,108 161,106 153,121" fill="${alt('flag') ? '#f472b6' : '#facc15'}"/>
    <polygon points="170,105 185,103 177,118" fill="${alt('flag') ? '#f472b6' : '#facc15'}"/>
  </g>

  <!-- tent -->
  <g${m('tent')}>
    <line x1="108" y1="150" x2="108" y2="138" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
    <polygon points="108,150 52,214 164,214" fill="${alt('tent') ? '#14b8a6' : '#f97316'}"/>
    <polygon points="108,174 86,214 130,214" fill="#0f172a" opacity="0.55"/>
    <path d="M108 150 L80 214" stroke="#ffffff" stroke-width="1.5" opacity="0.25"/>
  </g>

  <!-- lantern -->
  <line x1="326" y1="206" x2="326" y2="112" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
  <path d="M326 112 L300 112 L300 122" stroke="#475569" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <g${m('lantern')}>
    <circle cx="300" cy="139" r="24" fill="${alt('lantern') ? '#38bdf8' : '#fbbf24'}" opacity="0.16"/>
    <rect x="286" y="122" width="28" height="34" rx="6" fill="${alt('lantern') ? '#38bdf8' : '#fbbf24'}"/>
    <rect x="292" y="128" width="16" height="22" rx="4" fill="#fff7ed" opacity="0.55"/>
    <rect x="283" y="118" width="34" height="5" rx="2" fill="#334155"/>
    <rect x="283" y="155" width="34" height="5" rx="2" fill="#334155"/>
  </g>

  <!-- campfire -->
  <g${m('fire')}>
    <circle cx="234" cy="200" r="26" fill="${alt('fire') ? '#38bdf8' : '#fb923c'}" opacity="0.12"/>
    <path d="M234 180 Q247 195 241 206 Q237 214 228 207 Q221 196 234 180 Z" fill="${alt('fire') ? '#38bdf8' : '#fb923c'}"/>
    <path d="M234 192 Q240 199 237 205 Q233 209 229 204 Q227 197 234 192 Z" fill="#fde68a"/>
    <line x1="220" y1="216" x2="248" y2="212" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    <line x1="220" y1="212" x2="248" y2="216" stroke="#92400e" stroke-width="6" stroke-linecap="round"/>
  </g>

  <!-- bush -->
  <g${m('bush')} fill="${alt('bush') ? '#7c3aed' : '#166534'}">
    <circle cx="308" cy="228" r="12"/>
    <circle cx="322" cy="224" r="14"/>
    <circle cx="336" cy="232" r="10"/>
  </g>

  <!-- decorative rocks + grass -->
  <ellipse cx="32" cy="238" rx="18" ry="8" fill="#243354"/>
  <ellipse cx="268" cy="240" rx="12" ry="5" fill="#243354"/>
  <g stroke="#3b5478" stroke-width="2" stroke-linecap="round" opacity="0.8">
    <line x1="70" y1="240" x2="68" y2="230"/>
    <line x1="78" y1="242" x2="81" y2="232"/>
    <line x1="196" y1="240" x2="194" y2="231"/>
  </g>`;
}

/** Returns a complete inline SVG string for one panel. */
export function spotSceneSvg(scene: SpotSceneId, side: 'left' | 'right', selectedIds: readonly string[]): string {
  const selected = new Set(selectedIds);
  const m: Mark = (id) => (side === 'right' && selected.has(id) ? ` data-diff-id="${id}"` : '');
  const body = scene === 'garden' ? garden(m) : camp(m);
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${body}</svg>`;
}