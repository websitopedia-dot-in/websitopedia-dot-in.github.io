/*
 * Flat SVG drawings for every 3D model. They show when WebGL is not
 * available, while the 3D loads, and as product card images until the 3D
 * snapshots are ready.
 */
const G = '#c99a3b', W = '#5e1424', C = '#f7eedd';
const svg = (body, vb = '0 0 200 160') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const shadow = (cx = 100, cy = 142, rx = 70) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="9" fill="#5a2a1a" opacity=".16"/>`;
const plate = (cx = 100, cy = 128, rx = 82) => `<ellipse cx="${cx}" cy="${cy + 4}" rx="${rx}" ry="${rx * 0.22}" fill="#a87a2c"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.22}" fill="#e2b85e"/><ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.8}" ry="${rx * 0.17}" fill="none" stroke="#b8862f" stroke-width="1.5"/>`;
const ball = (cx, cy, r) => {
  let dots = '';
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = Math.sqrt(i / 26) * r * 0.85;
    dots += `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${(r * 0.11).toFixed(1)}" fill="#f2b04a" opacity=".85"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#d9822a"/>${dots}<circle cx="${cx - r * 0.35}" cy="${cy - r * 0.4}" r="${r * 0.18}" fill="#fff3d0" opacity=".5"/>`;
};
const diamond = (cx, cy, s) => `<path d="M${cx - 40 * s} ${cy} L${cx} ${cy - 16 * s} L${cx + 40 * s} ${cy} L${cx} ${cy + 16 * s} Z" fill="#f1e2c2"/><path d="M${cx - 40 * s} ${cy} L${cx} ${cy + 16 * s} L${cx + 40 * s} ${cy} L${cx + 40 * s} ${cy + 6 * s} L${cx} ${cy + 22 * s} L${cx - 40 * s} ${cy + 6 * s} Z" fill="#d8c39a"/><path d="M${cx - 30 * s} ${cy} L${cx} ${cy - 12 * s} L${cx + 30 * s} ${cy} L${cx} ${cy + 12 * s} Z" fill="#e9e9ec" opacity=".75"/>`;
const block = (x, y, w, h, top, side, front) => `<path d="M${x} ${y} l${w * 0.5} -${h * 0.35} l${w * 0.5} ${h * 0.35} l-${w * 0.5} ${h * 0.35} Z" fill="${top}"/><path d="M${x} ${y} l${w * 0.5} ${h * 0.35} v${h} l-${w * 0.5} -${h * 0.35} Z" fill="${front}"/><path d="M${x + w} ${y} l-${w * 0.5} ${h * 0.35} v${h} l${w * 0.5} -${h * 0.35} Z" fill="${side}"/>`;
const bowl = (fill, bits) => `${shadow()}<path d="M30 92 Q100 104 170 92 Q160 140 100 142 Q40 140 30 92 Z" fill="#c9973c"/><ellipse cx="100" cy="92" rx="70" ry="14" fill="#e2b85e"/><path d="M36 92 Q100 40 164 92 Q100 104 36 92 Z" fill="${fill}"/>${bits}`;
const squiggles = (col) => {
  let s = '';
  for (let i = 0; i < 16; i++) { const x = 52 + (i * 37) % 96, y = 70 + (i * 13) % 20; s += `<path d="M${x} ${y} q6 -5 12 0 t12 0" stroke="${col}" stroke-width="3" fill="none" stroke-linecap="round"/>`; }
  return s + '<circle cx="78" cy="76" r="4" fill="#8a4a2a"/><circle cx="118" cy="72" r="4" fill="#8a4a2a"/><ellipse cx="100" cy="64" rx="7" ry="3" fill="#2f5a22"/>';
};
const jar = (oil, cloth, x = 100, s = 1) => `<g transform="translate(${x} 0) scale(${s}) translate(-100 0)"><rect x="62" y="44" width="76" height="92" rx="12" fill="${oil}"/><rect x="62" y="44" width="76" height="92" rx="12" fill="#fff" opacity=".12"/><rect x="64" y="78" width="72" height="30" fill="${C}"/><circle cx="100" cy="88" r="5" fill="${G}"/><path d="M58 46 Q100 14 142 46 L146 54 Q100 46 54 54 Z" fill="${cloth}"/><rect x="68" y="40" width="64" height="5" fill="#9a7448"/></g>`;
const box = (fill, labelCol) => `${shadow(100, 144, 60)}<path d="M58 40 L128 30 L150 42 L150 136 L80 146 L58 134 Z" fill="${fill}"/><path d="M58 40 L80 52 L80 146 L58 134 Z" fill="#000" opacity=".2"/><path d="M58 40 L128 30 L150 42 L80 52 Z" fill="#fff" opacity=".15"/><rect x="88" y="70" width="52" height="40" fill="${labelCol}" transform="skewY(-8)"/>`;

export const ART = {
  laddu: svg(`${shadow()}${ball(84, 86, 46)}${ball(140, 108, 30)}`),
  katli: svg(`${shadow()}${diamond(80, 104, 1)}${diamond(124, 88, 0.9)}`),
  kalakand: svg(`${shadow()}${block(40, 70, 90, 40, '#f3e1b6', '#d8c08a', '#e6cf9c')}<g fill="#86a63a"><rect x="70" y="62" width="10" height="3" transform="rotate(20 70 62)"/><rect x="88" y="70" width="10" height="3"/><rect x="80" y="54" width="10" height="3" transform="rotate(-30 80 54)"/></g>${block(118, 92, 54, 26, '#f3e1b6', '#d8c08a', '#e6cf9c')}`),
  barfi: svg(`${shadow()}${block(44, 78, 96, 22, '#a8bb58', '#c8b48a', '#e9dbbd')}<path d="M44 92 l48 33.6 l48 -33.6" stroke="#9cb04a" stroke-width="8" fill="none"/>${block(110, 58, 64, 18, '#a8bb58', '#c8b48a', '#e9dbbd')}`),
  halwa: svg(bowl('#d2531e', '<g fill="#f1dfba"><rect x="80" y="66" width="16" height="4" transform="rotate(-20 80 66)"/><rect x="108" y="72" width="16" height="4" transform="rotate(15 108 72)"/></g><circle cx="98" cy="60" r="3" fill="#86a63a"/>')),
  kova: svg(`${plate()}<g fill="#c9915c"><ellipse cx="70" cy="118" rx="28" ry="12"/><ellipse cx="128" cy="118" rx="28" ry="12"/><ellipse cx="100" cy="102" rx="28" ry="12"/></g><g fill="#86a63a"><rect x="64" y="114" width="10" height="3"/><rect x="122" y="114" width="10" height="3"/><rect x="94" y="98" width="10" height="3"/></g>`),
  mixture: svg(bowl('#d8962e', squiggles('#f2bb52'))),
  spicy: svg(bowl('#c8501e', squiggles('#e0702a') + '<path d="M120 60 l16 6" stroke="#b02010" stroke-width="4" stroke-linecap="round"/>')),
  chakli: svg(`${plate()}<g fill="none" stroke="#c47c34" stroke-width="7" stroke-linecap="round"><path d="M70 112 m0 0 a6 3 0 1 1 12 0 a14 7 0 1 1 -28 0 a22 11 0 1 1 44 0 a30 15 0 1 1 -60 0"/><path d="M126 106 a6 3 0 1 1 12 0 a14 7 0 1 1 -28 0 a22 11 0 1 1 44 0"/></g>`),
  biscuit: svg(`${shadow()}<g>${[0, 1, 2, 3].map((i) => `<ellipse cx="96" cy="${126 - i * 12}" rx="44" ry="14" fill="#b8782e"/><ellipse cx="96" cy="${122 - i * 12}" rx="44" ry="14" fill="#e0aa5a"/>`).join('')}</g><g fill="#fff6e0"><circle cx="86" cy="84" r="1.6"/><circle cx="104" cy="88" r="1.6"/><circle cx="96" cy="80" r="1.6"/></g>`),
  cookie: svg(`${shadow()}${[[70, 110], [128, 116], [100, 90]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="${Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = 28 + 4 * Math.cos(a * 8); return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r * 0.42).toFixed(1)}`; }).join(' ')} Z" fill="#e4b062"/><circle cx="0" cy="-2" r="5" fill="#a3182a"/></g>`).join('')}`),
  savoury: svg(`${shadow()}${[0, 1, 2, 3].map((i) => block(52 + (i % 2) * 6, 98 - i * 9, 92, 8, '#e8c07a', '#b8843a', '#d4a05a')).join('')}`),
  pickle: svg(`${shadow(100, 140, 46)}${jar('#8e2410', '#7a1a26')}`),
  pickleRegional: svg(`${shadow(100, 140, 46)}${jar('#9a6612', '#2f5a3a')}`),
  pickleTrio: svg(`${shadow(100, 142, 80)}${jar('#4f5a18', '#a8541a', 100, 0.8)}${jar('#8e2410', '#7a1a26', 62, 0.7)}${jar('#9a6612', '#2f5a3a', 140, 0.7)}`),
  beverage: svg(`${shadow(100, 144, 40)}<path d="M84 140 V68 Q84 58 92 50 V30 h16 V50 Q116 58 116 68 V140 Z" fill="#f0c160"/><rect x="90" y="22" width="20" height="10" fill="${G}"/><rect x="84" y="84" width="32" height="30" fill="${W}"/><circle cx="100" cy="94" r="4" fill="${G}"/>`),
  drink: svg(`${shadow(100, 144, 40)}<path d="M74 40 L84 140 H116 L126 40 Z" fill="#fff" opacity=".35"/><path d="M78 64 L85 138 H115 L122 64 Z" fill="#c8283e"/><rect x="88" y="60" width="16" height="16" fill="#fff" opacity=".5" transform="rotate(12 96 68)"/><path d="M110 20 L102 120" stroke="${W}" stroke-width="5"/>`),
  chocolate: svg(`${shadow()}<path d="M36 100 L120 70 L168 94 L84 124 Z" fill="#4a2212"/><g fill="#5a2c18">${[0, 1, 2, 3].map((i) => `<path d="M${50 + i * 18} ${98 - i * 6} l14 -5 l10 5 l-14 5 Z"/>`).join('')}</g><path d="M104 76 L120 70 L168 94 L152 100 Z" fill="${W}"/><path d="M98 78 L104 76 L152 100 L146 102 Z" fill="${G}"/>`),
  chocBox: svg(`${shadow()}<path d="M30 96 L100 72 L170 96 L100 120 Z" fill="${W}"/><path d="M30 96 L100 120 V134 L30 110 Z" fill="#4a0f1c"/><path d="M170 96 L100 120 V134 L170 110 Z" fill="#3a0b16"/>${[[70, 96], [100, 86], [130, 96], [100, 106], [84, 104], [116, 104], [84, 90], [116, 90]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="${['#4a2212', '#7a4426', '#f2e6cc'][i % 3]}"/>`).join('')}`),
  frozen: svg(box('#f4f1ea', W) + `<path d="M114 70 v24 M102 76 l24 12 M126 76 l-24 12" stroke="#3d6f8a" stroke-width="3" transform="skewY(-8)"/>`),
  samosa: svg(`${shadow()}<rect x="30" y="110" width="140" height="18" rx="4" fill="#f6ecd8"/>${[[64, 112], [104, 108], [140, 112]].map(([x, y]) => `<path d="M${x - 24} ${y} L${x} ${y - 44} L${x + 24} ${y} Z" fill="#d99a48"/><path d="M${x} ${y - 44} L${x + 24} ${y} L${x + 6} ${y + 4} Z" fill="#b87a30"/>`).join('')}`),
  sweets: svg(`${plate(100, 120, 86)}${ball(72, 96, 24)}${ball(108, 84, 22)}${diamond(132, 112, 0.6)}`),
  hero: svg(`<circle cx="160" cy="80" r="60" fill="#ffd98a" opacity=".25"/>${plate(100, 132, 88)}${block(56, 108, 44, 18, '#f3e1b6', '#d8c08a', '#e6cf9c')}${block(106, 110, 40, 14, '#a8bb58', '#c8b48a', '#e9dbbd')}${ball(52, 58, 26)}${ball(146, 44, 22)}${diamond(160, 98, 0.45)}${diamond(36, 100, 0.4)}<path d="M152 0 Q148 14 148 22" stroke="#e8a830" stroke-width="5" fill="none"/>`, '0 0 200 160'),
  kadhai: svg(`<ellipse cx="100" cy="130" rx="54" ry="10" fill="#ff8a2a" opacity=".45"/><path d="M22 70 Q100 160 178 70 Z" fill="#c9973c"/><ellipse cx="100" cy="70" rx="78" ry="16" fill="#e2b85e"/><ellipse cx="100" cy="72" rx="66" ry="12" fill="#efd39a"/><path d="M120 70 L160 10" stroke="#b8862f" stroke-width="6" stroke-linecap="round"/>`),
  gift: svg(`${shadow(100, 146, 76)}<path d="M40 96 L100 76 L160 96 L100 116 Z" fill="#4a0f1c"/><path d="M40 96 L100 116 V146 L40 126 Z" fill="${W}"/><path d="M160 96 L100 116 V146 L160 126 Z" fill="#4a0f1c"/>${ball(84, 96, 9)}${ball(116, 96, 9)}<path d="M36 50 L100 30 L164 50 L100 70 Z" fill="${W}"/><path d="M68 40 L132 60 M132 40 L68 60" stroke="${G}" stroke-width="6"/><g fill="#ffcf6a"><ellipse cx="26" cy="130" rx="4" ry="9"/><ellipse cx="176" cy="126" rx="4" ry="9"/></g>`),
};
ART.signature = ART.laddu;
ART.detail = ART.laddu;
ART.mixtures = ART.mixture; ART.biscuits = ART.biscuit; ART.pickles = ART.pickle;
ART.beverages = ART.beverage; ART.chocolates = ART.chocolate;

export const artURL = (key) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART[key] || ART.laddu);
