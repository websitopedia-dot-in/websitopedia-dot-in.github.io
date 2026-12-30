// One picture per section. Each gets (c, t, S, on): on is how far its tap has opened, 0 to 1.
import { DARK, OIL, DEEP, PALE, MILK, RED, TAU, f, s, r, o, ln, at, rnd, lerp, cl, mix, text, pour, nozzle, PACKS, bottle, smoke } from './kit.js?v=7';
export const TIP = { packs: [0, -296], heat: [0, -296], dish: [0, -300], make: [0, -300], shop: [0, -300] };

// hero: a big bottle tipped over a funnel. Box here is measured from the funnel's mouth.
export function hero(c, t, S, on, k) {
  const p = { ...PACKS.p1, w: 62, h: 300, nw: 17, nh: 38, sh: 66 }, a = -2.02 + S.tip * .16, mx = Math.sin(a) * p.h, my = -Math.cos(a) * p.h; // mouth
  const X = -mx + 2, Y = -118 - my;
  c.save(); c.translate(X, Y); bottle(c, p, 1, { a, surf: my - 34 + Math.sin(t * .8) * 2 * S.live, wave: S.tip * .16 + Math.sin(t * 1.3) * .012 * S.live, t, cap: 0 }); c.restore();
  pour(c, 2, -120, 0, 6, 17 + S.glug * 9 + Math.sin(t * 6) * 1.4 * S.live, t, S.still);
  f(c, 'rgba(236,250,250,.42)', 'M-46-8H46L15 40V66H-15V40Z'); f(c, OIL, 'M-30 12H30L12 42V66H-12V42Z'); o(c, PALE, 0, 12, 30, 5); s(c, 'rgba(255,255,255,.9)', 3, 'M-46-8L-15 40V66M46-8L15 40V66'); o(c, 'rgba(255,255,255,.35)', 0, -8, 46, 8); s(c, '#fff', 2.4, 'M-46-8A46 8 0 1 0 46-8A46 8 0 1 0-46-8');
}
export function packs(c, t, S, on) {
  r(c, '#f3dfb4', -180, -12, 360, 12, 3); r(c, '#dcc38f', -180, -3, 360, 4);
  const p = PACKS[S.pack], lv = S.fill, a = Math.min(1, Math.abs(S.slide)), k = 1 - a, x = (p.tin ? -43 : 0) + S.slide * 40, tipY = TIP.packs[1]; if (k < .02) { nozzle(c, 0, tipY - 4); return; }
  o(c, 'rgba(58,18,56,.14)', x, -11, p.w * 1.25 * k, 6 * k); if (on > .99 && lv < .995 && a < .02) pour(c, 0, tipY, 0, p.tin ? -12 - p.h - 4 : -12 - p.h * .93 * lv, 9, t, S.still);
  at(c, x, -12, k, () => bottle(c, p, lv, { t, wave: Math.sin(t * 7) * .02 * (lv < 1 && lv > 0 ? 1 : 0), cap: S.cap })); nozzle(c, 0, tipY - 4);
}
export function heat(c, t, S, on) {
  const T = S.temp, h = cl((T - 30) / 210), rdy = T >= 185 && T <= 212, hot = T > 212;
  r(c, '#2a0d28', -150, -14, 300, 14, 4); for (const x of [-96, 96]) f(c, '#1c081b', `M${x - 13}-14L${x - 6}-62H${x + 6}L${x + 13}-14Z`); r(c, '#4b2248', -44, -26, 88, 12, 5);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 17, H = (4 + h * 43) * (1 - Math.abs(i - 4) * .07) + Math.sin(t * 13 + i * 2) * 3 * S.live; f(c, '#3f7df2', `M${x - 9}-27Q${x - 10} ${(-27 - H * .6).toFixed(1)} ${x} ${(-27 - H).toFixed(1)}Q${x + 10} ${(-27 - H * .6).toFixed(1)} ${x + 9}-27Z`); f(c, '#bfe0ff', `M${x - 4}-27Q${x - 5} ${(-27 - H * .3).toFixed(1)} ${x} ${(-27 - H * .56).toFixed(1)}Q${x + 5} ${(-27 - H * .3).toFixed(1)} ${x + 4}-27Z`); }
  for (const k of [-1, 1]) s(c, '#17121b', 11, `M${k * 134}-150Q${k * 172}-158 ${k * 163}-128Q${k * 156}-112 ${k * 128}-122`);
  f(c, '#2c2731', 'M-142-152C-130-86-74-58 0-58S130-86 142-152Z'); f(c, '#443c4b', 'M-124-128C-104-86-60-70-14-66C-66-76-98-96-112-130Z'); o(c, '#57505f', 0, -152, 142, 27); o(c, '#211c26', 0, -150, 132, 22);
  const col = hot ? mix('#ffd95c', '#8a4a12', cl((T - 212) / 26)) : mix('#f39a00', '#ffdc66', cl((T - 60) / 130)); const lv = S.oilIn, fy = lerp(-137, -146, lv), rx = 108 * Math.sqrt(lv), ry = 16 * Math.sqrt(lv), pouring = on > .99 && S.pouring; o(c, '#3a333f', 0, -141, 96, 14); c.save(); c.beginPath(); c.ellipse(0, -150, 132, 22, 0, 0, TAU); c.clip(); if (lv > .005) o(c, col, 0, fy, rx, ry); if (pouring && lv > .02) for (let i = 0; i < 3; i++) { const q = (t * 1.5 + i / 3) % 1; c.strokeStyle = `rgba(255,255,255,${(.8 * (1 - q)).toFixed(2)})`; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, fy, Math.min(rx, 12 + q * 52), Math.min(ry, 3 + q * 9), 0, 0, TAU); c.stroke(); } c.restore(); c.save(); c.beginPath(); c.ellipse(0, fy, rx, ry, 0, 0, TAU); c.clip(); for (let i = 0; i < 8; i++) { const q = (t * (.1 + h * .5) + i / 8) % 1; c.strokeStyle = `rgba(255,255,255,${(.5 * (1 - q) * cl(h * 2)).toFixed(3)})`; c.lineWidth = 2.2; c.beginPath(); c.ellipse((rnd(i) - .5) * 130, -146 + (rnd(i + 4) - .5) * 14, q * 34, q * 6, 0, 0, TAU); c.stroke(); } c.restore();
  // cumin, once it has been thrown in
  if (S.seedAge < 90) { const g = S.seedAge; for (let i = 0; i < 26; i++) { const fall = cl(g / .45 - rnd(i) * .5), x = (rnd(i) - .5) * 150, y1 = -146 + (rnd(i + 6) - .5) * 16, hop = rdy && fall >= 1 ? Math.abs(Math.sin(t * (9 + rnd(i) * 6) + i)) * 24 * S.live * cl(1 - (g - 4) / 3) : 0; at(c, x, lerp(-260, y1, fall * fall) - hop, 1, () => o(c, S.burnt && fall >= 1 ? '#1a0d08' : '#8a5420', 0, 0, 5, 2), rnd(i) * 3 + (hop > 1 ? t * 6 * S.live : 0)); if (rdy && g < 7 && fall >= 1 && i % 3 === 0 && S.live) { const q = (t * 2.4 + rnd(i)) % 1; o(c, PALE, x + (rnd(i + 2) - .5) * 60 * q, y1 - Math.sin(q * Math.PI) * 44, 2.4 * (1 - q) + 1); } } }
  if (rdy && lv > .6) smoke(c, 0, -160, S.still ? 1.3 : t, 6, 'rgba(255,255,255,.75)'); if (hot && lv > .6) smoke(c, 0, -160, S.still ? 1.3 : t * 1.5, 14, 'rgba(48,30,44,.85)', 1.15);
  if (pouring) pour(c, 0, TIP.heat[1], 0, fy + 2, 15, t, S.still); nozzle(c, 0, TIP.heat[1] - 4);
}

// ---------- four dishes ----------
const steel = (c, w, y = 0) => { f(c, '#cfd8dc', `M${-w} ${y - 52}C${-w * .92} ${y - 14} ${-w * .5} ${y} 0 ${y}S${w * .92} ${y - 14} ${w} ${y - 52}Z`); f(c, '#f3f8f9', `M${-w * .86} ${y - 40}C${-w * .7} ${y - 14} ${-w * .4} ${y - 8} ${-w * .2} ${y - 6}C${-w * .5} ${y - 16} ${-w * .66} ${y - 26} ${-w * .72} ${y - 42}Z`); o(c, '#eef3f5', 0, y - 52, w, w * .2); };
const coriander = (c, x, y, k = 1) => { for (let i = 0; i < 5; i++) o(c, i % 2 ? '#3e9a3c' : '#6fbf4b', x + Math.cos(i * 1.3) * 6 * k, y + Math.sin(i * 1.3) * 3 * k, 5 * k, 3 * k, i); };
const chilli = (c, x, y, a, col = '#3f9a3a') => at(c, x, y, 1, () => { f(c, col, 'M0 0C10-9 34-8 50 2C34 6 10 8 0 0Z'); s(c, '#2c6b2a', 3, 'M0 0Q-6-4-9-2'); }, a);
// a small kadhai on a flame; what is cooking is drawn inside its mouth
function pan(c, t, S, inside, steam) {
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 15, H = 13 + Math.sin(t * 13 + i * 2) * 2 * S.live; f(c, '#3f7df2', `M${x - 7}-1Q${x - 8} ${(-1 - H * .6).toFixed(1)} ${x} ${(-1 - H).toFixed(1)}Q${x + 8} ${(-1 - H * .6).toFixed(1)} ${x + 7}-1Z`); }
  for (const x of [-82, 82]) f(c, '#1c081b', `M${x - 9} 0L${x - 5}-34H${x + 5}L${x + 9} 0Z`); for (const k of [-1, 1]) s(c, '#17121b', 8, `M${k * 112}-78Q${k * 140}-84 ${k * 134}-62Q${k * 128}-50 ${k * 106}-58`);
  f(c, '#2c2731', 'M-116-78C-106-32-62-14 0-14S106-32 116-78Z'); f(c, '#443c4b', 'M-102-64C-88-36-54-24-16-20C-58-26-86-46-94-66Z'); o(c, '#57505f', 0, -80, 117, 27); o(c, '#211c26', 0, -79, 109, 23); inside(); if (steam && S.live) smoke(c, 0, -100, t * .8, 4, 'rgba(255,255,255,.45)', .5);
}
const oilIn = (c, S, a) => { const k = Math.sqrt(S.dishOil) * .62; if (k > .02 && a > .02) o(c, OIL, 0, -75, 100 * k, 18 * k); };
const spice = (c, t, S, q) => { for (let i = 0; i < 20; i++) { const d = cl((q - i * .02) / .3); if (!d) continue; const hop = d === 1 && q < 1.6 ? Math.abs(Math.sin(t * 11 + i)) * 9 * S.live : 0; o(c, i % 3 ? '#7a4a1c' : '#b98a3a', (rnd(i) - .5) * 96, lerp(-150, -76 + (rnd(i + 6) - .5) * 14, d * d) - hop, 4, 1.8, rnd(i) * 3); } const d = cl((q - .15) / .3); if (d) for (const [x, a] of [[-40, .3], [18, -.4]]) chilli(c, x, lerp(-150, -76, d * d), a, '#a8231a'); };
export const DISH = {
  aloo(c, t, S) {
    const q = S.cook, g = cl(q - 1.7); if (g > 0) for (const [x, y, a] of [[-114, -14, -.1], [-108, -27, .12]]) at(c, x, y, g, () => { o(c, '#d98a25', 0, 0, 34, 12); o(c, '#f3b04a', -2, -3, 30, 9); o(c, '#ffd07c', -8, -6, 13, 3); }, a);
    pan(c, t, S, () => { oilIn(c, S, 1 - g); spice(c, t, S, q); if (g > 0) { o(c, '#c8401a', 0, -77, 104 * Math.sqrt(g), 21 * Math.sqrt(g)); o(c, '#e4622a', -5, -79, 88 * Math.sqrt(g), 15 * Math.sqrt(g)); }
      for (let i = 0; i < 11; i++) { const d = cl((q - .9 - i * .05) / .3); if (!d) continue; const x = -72 + (i * 53) % 145, y = -84 + (i % 3) * 8; at(c, x, lerp(-152, y, d * d) + (d === 1 ? Math.sin(t * 1.4 + i) * 1.2 * S.live * g : 0), .92, () => { f(c, '#f1c65a', 'M-14 3L-9-9L6-11L15-2L10 7Z'); f(c, '#ffe08b', 'M-9-9L6-11L3-4L-8-2Z'); }, i); }
      if (q > 2.6) { const k = cl((q - 2.6) * 3); for (const x of [-50, 0, 46]) coriander(c, x, -86, k); at(c, 26, -78, k, () => chilli(c, 0, 0, -.3, '#c51f1a')); } }, q > .2);
  },
  bharta(c, t, S) {
    const q = S.cook, g = cl((q - 1.5) / .8); at(c, -122, -15, .56, () => { f(c, '#3a2030', 'M-44 6C-50-22-10-30 20-20C44-12 46 10 24 18C-4 28-38 26-44 6Z'); f(c, '#6b4a3a', 'M-34 0C-32-16-8-20 12-16C-6-14-24-8-28 4Z'); f(c, '#4b8f3c', 'M22-20C34-30 50-24 54-14C46-14 44-4 40 2C38-8 30-16 22-20Z'); for (let i = 0; i < 6; i++) ln(c, '#c98a4d', 3, -30 + i * 9, 12 - i, -24 + i * 9, 16 - i); });
    pan(c, t, S, () => { oilIn(c, S, 1 - g * .8); for (let i = 0; i < 26; i++) { const d = cl((q - i * .03) / .3); if (!d) continue; const x = (rnd(i) - .5) * 150, y = -78 + (rnd(i + 6) - .5) * 22; at(c, x, lerp(-152, y, d * d), 1, () => r(c, ['#e23a24', '#f6e6ee', '#7fb24a', '#f3a08a'][i % 4], -5, -3, 10, 6, 2), rnd(i) * 3); }
      if (g > 0) { const k = Math.sqrt(g); at(c, 0, -74, k, () => { f(c, '#9a5a32', 'M-94 0C-84-26-40-38 0-36S84-26 94 0C62 18-62 18-94 0Z'); for (let i = 0; i < 26; i++) o(c, ['#b9713f', '#7c4426', '#c98a4d'][i % 3], (rnd(i) - .5) * 150, -4 - rnd(i + 3) * 22 * (1 - Math.abs(rnd(i) - .5) * 1.6), 9, 4.6, rnd(i) * 2); for (let i = 0; i < 9; i++) r(c, i % 2 ? '#e23a24' : '#f3e2f0', -64 + i * 16, -10 - (i % 3) * 7, 8, 5, 1); }); }
      if (q > 2.5) { const k = cl((q - 2.5) * 3); coriander(c, -30, -100, 1.2 * k); coriander(c, 34, -96, 1.2 * k); at(c, -10, -104, k, () => chilli(c, 0, 0, -.2)); } }, q > .2);
  },
  achaar(c, t, S) { const lv = -4 - S.dishOil * 132; for (const [x, a] of [[-112, -.2], [110, .3]]) at(c, x, -20, 1, () => { f(c, '#5da23f', 'M-32 4C-36-18-10-28 14-20C34-14 36 8 20 16C-2 24-28 20-32 4Z'); f(c, '#93cc5b', 'M-22-2C-20-14-4-18 8-15C-4-12-14-6-16 4Z'); }, a); f(c, 'rgba(236,250,250,.4)', 'M-84-8V-138Q-84-152-66-154H66Q84-152 84-138V-8Q84 0 74 0H-74Q-84 0-84-8Z'); c.save(); c.beginPath(); c.roundRect(-80, -150, 160, 147, 10); c.clip(); r(c, '#f2a200', -80, lv, 160, 160); for (let i = 0; i < 24; i++) { const x = -66 + (i % 6) * 27, y = -14 - Math.floor(i / 6) * 30 + (i % 2) * 8; at(c, x, y, 1, () => { f(c, i % 2 ? '#c9782a' : '#a8571f', 'M-15 6Q-14-10 2-11Q15-10 15 5Q2 10-15 6Z'); s(c, '#6b9a35', 3.4, 'M-14 4Q-12-9 2-10Q13-9 14 3'); }, (rnd(i) - .5) * 1.4); } for (let i = 0; i < 40; i++) o(c, ['#d3341d', '#3b1c10', '#e8c35a'][i % 3], (rnd(i) - .5) * 152, -4 - rnd(i + 5) * 128, 2.6, 2); r(c, 'rgba(255,196,40,.32)', -80, lv, 160, 160); r(c, PALE, -80, lv, 160, 4); r(c, 'rgba(255,255,255,.6)', -70, -136, 9, 116, 5); c.restore(); s(c, '#fff', 3, 'M-84-8V-138Q-84-152-66-154H66Q84-152 84-138V-8Q84 0 74 0H-74Q-84 0-84-8Z'); },
  muri(c, t, S) { for (let i = 0; i < 9; i++) at(c, [-130, -110, -96, -122, 104, 118, 132, 96, 124][i], [-5, -8, -4, -14, -5, -10, -4, -13, -17][i], 1, () => o(c, '#fff3cf', 0, 0, 8, 4.4), i); chilli(c, 74, -8, -.1); f(c, '#e8d7b0', 'M-70-122L-22 0H26L74-122Z'); f(c, '#d3bd8d', 'M20-122L6 0H26L74-122Z'); for (let j = 0; j < 7; j++) ln(c, 'rgba(58,18,56,.35)', 2, -58 + j * 5, -106 + j * 14, 8 + (j % 2) * 8, -106 + j * 14); o(c, '#c9b07c', 2, -122, 72, 13); for (let i = 0; i < 64; i++) { const x = (rnd(i) - .5) * 126, y = -126 - rnd(i + 4) * 34 * (1 - Math.abs(x) / 78); at(c, 2 + x, y, 1, () => o(c, i % 4 ? '#fff6dc' : '#f2deb0', 0, 0, 8.6, 4.6), rnd(i) * 3); } for (let i = 0; i < 9; i++) { o(c, '#c0693a', -44 + i * 11, -136 - (i % 3) * 8, 5, 4); r(c, i % 2 ? '#e23a24' : '#c86bb0', -40 + i * 10, -146 - (i % 2) * 9, 7, 5, 1); } coriander(c, -20, -152); coriander(c, 24, -146); }
};
export const SPOONS = { aloo: [2, 1.4], bharta: [2, 1.4], achaar: [3, 1.35, 1], muri: [1, .95] };
// S.spoon counts spoonfuls: the whole part is how many are in, the rest is this one filling and tipping. The spoon never leaves the picture.
// Once all are in, S.cook runs from 0: spices, then the vegetables, then the gravy or the brinjal, in the order of the steps beside it.
export const COOKS = { aloo: 1, bharta: 1 };
export function dish(c, t, S, on) {
  const [n, k, cup] = SPOONS[S.dish], i = Math.min(n, Math.floor(S.spoon)), rest = i >= n, q = rest ? 0 : S.spoon - i, y = cup ? -250 : -232, top = S.dish === 'achaar' ? -164 : S.dish === 'muri' ? -174 : -96; S.cook = S.still ? 9 : COOKS[S.dish] ? Math.max(0, S.spoon - n) : 0;
  r(c, '#0c4438', -180, -8, 360, 10, 4); at(c, 0, -8, 1.22, () => DISH[S.dish](c, t, S));
  const go = on > .99 && !rest && S.spoon > 0, fill = S.still ? 1 : go ? cl(q / .4) : 0, tip = S.still || !go ? 0 : cl((q - .5) / .16) * (1 - cl((q - .9) / .1)), a = tip * .75, lv = fill * (1 - cl((q - .58) / .3));
  if (go && q < .4 && !S.still) pour(c, 0, TIP.dish[1], 0, y + 2, 7, t, S.still); if (q > .58 && q < .9) pour(c, -25 * k * Math.cos(a), y + 25 * k * Math.sin(a), -26 * k, top, 9 * Math.min(1, (.92 - q) * 9), t, S.still);
  at(c, 0, y, k, () => { if (cup) { f(c, 'rgba(236,250,250,.55)', 'M-24-8H24L19 28H-19Z'); if (lv > .02) f2(c, OIL, [-19, 26 - lv * 28, 19, 26 - lv * 28, 18, 27, -18, 27]); s(c, '#fff', 2.4, 'M-24-8L-19 28H19L24-8M24-2Q38 0 34 12Q32 20 21 18'); } else { f(c, '#dfe7ea', 'M20-4L88-19Q98-20 97-12Q95-6 86-7L22 6Z'); f(c, '#b4c1c6', 'M24 3L87-10L86-7L22 6Z'); f(c, '#c3ced3', 'M-29 1Q-24 17 0 17T29 1Z'); o(c, '#f1f6f7', 0, 1, 29, 10); o(c, '#93a2a8', 0, 1, 24, 7.4); if (lv > .02) o(c, OIL, 0, 1, 23 * Math.sqrt(lv), 7 * Math.sqrt(lv)); } }, -a);
  // how many are in, in words
  const got = S.still || rest ? n : i + (q > .7 ? 1 : 0), w = cup ? ['cups', 'कप'] : ['spoons', 'चम्मच']; if (n > 1) { text(c, S.hi ? `${n} में से ${got}` : `${got} of ${n}`, -122, y - 8, 21, PALE); text(c, w[S.hi ? 1 : 0], -122, y + 12, 15, MILK, 600); }
  nozzle(c, 0, TIP.dish[1] - 4);
}

// ---------- how it is made: five machines on one long floor ----------
const grain = (c, x, y, k = 1, i = 0) => o(c, i % 3 ? '#6b3d1c' : '#a76a2c', x, y, 3.6 * k, 3.3 * k);
const steelc = '#c9d3d6', post = '#8f6a9a', plum = '#5c2a59';
const MAKE = [
  // sieve: hopper and tray hang in one frame, the tray shakes on four short springs
  (c, t, S) => {
    for (const x of [-158, 146]) { r(c, post, x - 6, -254, 12, 254, 3); r(c, plum, x - 16, -8, 32, 8, 3); } r(c, post, -164, -262, 316, 12, 4);
    f(c, plum, 'M-124-250H-16L-46-188H-94Z'); for (let i = 0; i < 40; i++) grain(c, -106 + rnd(i) * 72, -243 + rnd(i + 2) * 36, 1, i);
    const sh = Math.sin(t * 16) * 4 * S.live; for (let i = 0; i < 20; i++) { const q = (t * .8 + rnd(i)) % 1; grain(c, -78 + rnd(i + 4) * 18, -188 + q * 50, 1, i); }
    for (const [x, y] of [[-136, -118], [92, -94]]) { const X = x < 0 ? -152 : 140; ln(c, steelc, 5, X, y, x + sh, y); s2(c, x + sh, X, y); }
    at(c, sh, 0, 1, () => { f(c, '#f7eefb', 'M-140-136L96-112L92-92L-142-116Z'); for (let i = 0; i < 24; i++) ln(c, '#8c5b92', 2, -134 + i * 9.4, -133 + i, -135 + i * 9.4, -119 + i); for (let i = 0; i < 40; i++) grain(c, -132 + rnd(i) * 214, -139 + rnd(i) * 22 - rnd(i + 7) * 7, 1, i); });
    for (let i = 0; i < 26; i++) { const q = (t * .9 + rnd(i)) % 1; grain(c, -116 + rnd(i + 5) * 184, -104 + q * 68, 1, i); }
    for (let i = 0; i < 9; i++) { const q = (t * .5 + i / 9) % 1; at(c, 92 + q * 44, -118 - Math.sin(q * 3) * 40, 1, () => o(c, '#e6d3a0', 0, 0, 6, 2), q * 9 + i); }
    r(c, plum, -156, -186, 16, 20, 3); at(c, -136, -176, 1, () => { o(c, '#8f9ba3', 0, 0, 17); o(c, '#eef3f5', 0, 0, 14); for (let i = 0; i < 3; i++) at(c, 0, 0, 1, () => o(c, '#75818b', 0, -7, 4, 7), i * TAU / 3 + (S.still ? 0 : t * 14)); o(c, plum, 0, 0, 3); }); if (S.live) for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; ln(c, `rgba(255,255,255,${(.8 * (1 - q)).toFixed(2)})`, 2.5, -112 + q * 170, -172 + i * 8 + q * 14, -92 + q * 176, -170 + i * 8 + q * 16); }
    f(c, plum, 'M-134-38H84L74-2H-124Z'); for (let i = 0; i < 46; i++) grain(c, -122 + rnd(i) * 194, -40 - rnd(i + 3) * 8, 1.1, i);
  },
  // press: a screw in a barrel. Everything is bolted to one bench; only the screw, the wheel and the oil move
  (c, t, S) => {
    const v = S.still ? 0 : t * 30; for (const x of [-104, 86]) { f(c, plum, `M${x - 13}-64H${x + 13}L${x + 19} 0H${x - 19}Z`); } r(c, plum, -136, -74, 258, 14, 4);
    r(c, '#8f9ba3', -170, -139, 54, 12, 3); at(c, -148, -133, 1, () => { o(c, '#a3271a', 0, 0, 34); o(c, RED, 0, 0, 27); for (let i = 0; i < 4; i++) ln(c, '#a3271a', 6, 0, 0, Math.cos(i * TAU / 4) * 29, Math.sin(i * TAU / 4) * 29); o(c, MILK, 0, 0, 7); }, S.still ? .4 : t * 2);
    f(c, '#c98a3a', 'M-104-256H-12L-38-176H-78Z'); f(c, '#e0a552', 'M-104-256H-84L-66-176H-78Z'); r(c, '#a86f28', -110, -262, 104, 10, 4); o(c, '#4a2812', -58, -257, 44, 4); for (let i = 0; i < 26; i++) grain(c, -96 + rnd(i) * 76, -262 - rnd(i + 3) * 9 * (1 - Math.abs(rnd(i) - .5)), 1.1, i);
    r(c, '#75818b', -118, -178, 236, 90, 12); r(c, '#96a2ab', -118, -178, 236, 14, 7); r(c, '#5b6670', -118, -178, 14, 90, 5); r(c, '#5b6670', 104, -178, 14, 90, 5);
    // the window in the barrel
    c.save(); c.beginPath(); c.roundRect(-94, -158, 188, 52, 8); c.clip(); r(c, '#2f1330', -94, -158, 188, 52); r(c, '#dfe7ea', -94, -140, 188, 16);
    for (let i = 0; i < 44; i++) { const q = (rnd(i) + (S.still ? 0 : t * .16)) % 1, x = -94 + q * 188, k = 1.25 - q * .8; grain(c, x, -153 + rnd(i + 9) * 42, k, i); if (q > .45) o(c, OIL, x + 3, -112 - rnd(i) * 10, 2.4, 2.4); }
    for (let i = -1; i < 7; i++) { const x = -94 + ((i * 34 + v) % 238 + 238) % 238 - 34; f2(c, '#aeb9bf', [x, -158, x + 13, -158, x + 27, -106, x + 14, -106]); f2(c, '#f2f7f8', [x, -158, x + 5, -158, x + 19, -106, x + 14, -106]); } c.restore();
    c.strokeStyle = '#eef3f5'; c.lineWidth = 4; c.beginPath(); c.roundRect(-94, -158, 188, 52, 8); c.stroke(); for (const x of [-111, 111]) for (const y of [-168, -98]) o(c, '#dfe5e8', x, y, 3.4);
    // oil falls through slots into a tray bolted under the barrel, then down a spout into the can
    for (let i = 0; i < 9; i++) { const x = -72 + i * 18, q = (t * 1.3 + rnd(i)) % 1; r(c, '#2f1330', x - 4, -92, 8, 4, 1); if (S.still || q < .8) o(c, OIL, x, -86 + (S.still ? .4 : q) * 12, 2.6, 4); }
    f(c, steelc, 'M-92-80H92V-68L40-58H16L-92-68Z'); f(c, OIL, 'M-86-78H86V-73H-86Z'); r(c, steelc, 18, -60, 20, 16, 2); pour(c, 28, -46, 28, -18, 8, t, S.still); f(c, '#e8edf0', 'M-8-34H64L58 0H-2Z'); f(c, '#c4ced3', 'M44-34H64L58 0H40Z'); o(c, '#c4ced3', 28, -34, 36, 7); o(c, OIL, 28, -33, 30, 5);
    // pressed cake leaves at the far end
    r(c, '#5b6670', 116, -146, 26, 28, 4); for (let i = 0; i < 3; i++) { const q = (S.still ? .5 : t * .5 + i / 3) % 1; at(c, 146, -112 + q * q * 84, 1, () => r(c, '#9a6a34', -9, -4, 18, 8, 3), q * 2); } f(c, plum, 'M120-30H176L168 0H128Z'); for (let i = 0; i < 7; i++) r(c, i % 2 ? '#9a6a34' : '#b5823f', 123 + (i % 4) * 12, -37 - (i % 2) * 5, 15, 8, 3);
  },
  // settling tank on a stand, cloth cone in a ring, clear tank: joined by pipes
  (c, t, S) => {
    const w = Math.sin(t * 2) * 2 * S.live; for (const x of [-148, -12]) { r(c, post, x - 5, -236, 10, 236, 3); r(c, plum, x - 13, -8, 26, 8, 3); } r(c, post, -150, -120, 140, 8, 3); r(c, post, -150, -82, 140, 7, 3);
    r(c, 'rgba(255,255,255,.5)', -136, -236, 112, 116, 12); r(c, '#cf8f1c', -130, -208 + w, 100, 84, 9); for (let i = 0; i < 26; i++) o(c, 'rgba(90,50,10,.55)', -122 + rnd(i) * 84, -200 + ((rnd(i + 3) * 72 + (S.still ? 0 : t * 5)) % 74), 2.4); s(c, '#fff', 3, 'M-136-224V-132Q-136-120-124-120H-36Q-24-120-24-132V-224'); r(c, steelc, -88, -120, 16, 14, 2);
    pour(c, -80, -106, -80, -72, 9, t, S.still); f(c, '#fff6df', 'M-134-78H-26L-62-36H-98Z'); for (let i = 0; i < 7; i++) ln(c, '#d8c79a', 1.6, -124 + i * 15, -76, -92 + i * 4, -38); pour(c, -80, -36, -80, -16, 7, t, S.still);
    f(c, steelc, 'M-108-24H-52V-14H22V-4H-100Z'); r(c, OIL, -100, -20, 40, 4, 2);
    r(c, 'rgba(255,255,255,.5)', 20, -196, 124, 192, 12); r(c, OIL, 26, -168 + w, 112, 160, 9); r(c, PALE, 26, -168 + w, 112, 5); r(c, 'rgba(255,255,255,.7)', 38, -150, 9, 120, 5); s(c, '#fff', 3, 'M20-184V-16Q20-4 32-4H132Q144-4 144-16V-184'); r(c, steelc, 14, -16, 14, 14, 3);
  },
  // filling line: filler and capper hang from one beam
  (c, t, S) => {
    const per = 1.7, q = S.still ? .4 : (t / per) % 1, n = S.still ? 0 : Math.floor(t / per), mv = q > .72 ? (q - .72) / .28 : 0, e = mv * mv * (3 - 2 * mv), dn = mv ? 0 : Math.sin(Math.min(1, q / .66) * Math.PI);
    for (const x of [-170, 170]) r(c, post, x - 6, -268, 12, 268, 3); r(c, post, -176, -276, 352, 16, 4); r(c, plum, -178, -18, 356, 10, 4); for (let i = 0; i < 13; i++) o(c, '#8c5b92', -168 + (i * 28 + e * 14) % 336, -5, 7);
    if (!mv && q < .66) pour(c, 0, -212, 0, -18 - 150 * cl(q / .66), 8, t, S.still);
    for (let i = -3; i < 4; i++) { const l = i < 0 ? 0 : i === 0 && !mv ? cl(q / .66) : 1, x = i * 74 + e * 74; if (Math.abs(x) < 168) at(c, x, -18, .74, () => bottle(c, PACKS.p1, l, { t, cap: i > 1 || (i === 1 && (mv || q > .33)) ? 1 : 0 })); }
    r(c, steelc, -9, -262, 18, 26, 2); nozzle(c, 0, -216); r(c, '#8f9ba3', 67, -262, 14, 44 + dn * 14, 2); r(c, steelc, 57, -226 + dn * 14, 34, 22, 5); if (!mv && q < .33) r(c, RED, 62, -206 + dn * 14, 24, 11, 3);
  },
  (c, t, S) => { const q = S.still ? 1 : (t * .42) % 1.3; for (const x of [-10, 130]) r(c, post, x - 4, -268, 8, 200, 2); r(c, post, -20, -276, 160, 12, 4); r(c, plum, -178, -8, 356, 8, 4); for (const [x, y] of [[-116, -8], [-116, -74]]) at(c, x, y, 1, () => carton(c)); f(c, '#a8743c', 'M-10-8V-96H130V-8Z'); for (let i = 0; i < 4; i++) { const g = cl(q * 4 - i * .7), y = lerp(-116, -16, g * g); if (q * 4 - i * .7 > -.8) { at(c, 14 + i * 31, y, .56, () => bottle(c, PACKS.p1, 1, { cap: 1 })); if (g < 1) { ln(c, '#8f9ba3', 3, 14 + i * 31, -268, 14 + i * 31, y - 134); r(c, steelc, 5 + i * 31, y - 138, 18, 9, 3); } } } f(c, '#c98f50', 'M-10-8V-70H130V-8Z'); r(c, DARK, 24, -56, 72, 30, 3); text(c, 'पीलाबाद', 60, -40, 16, PALE); f(c, '#dba566', 'M-10-70L-40-88H-30L-4-74Z'); f(c, '#dba566', 'M130-70L160-88H150L124-74Z'); }
];
const f2 = (c, col, p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
const s2 = (c, a, b, y) => { c.strokeStyle = '#8c5b92'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(lerp(b, a, i / 6), y + (i % 2 ? 6 : -6)); c.stroke(); };
function carton(c, k = 1) { r(c, '#c98f50', -44, -64, 88, 64, 2); r(c, '#a8743c', -44, -64, 88, 7); r(c, '#ecd3a4', -6, -64, 12, 64); r(c, DARK, -32, -44, 64, 24, 3); text(c, 'पीलाबाद', 0, -31, 14, PALE); }
export function make(c, t, S, on, W) {
  r(c, '#b78cc9', -W, -6, W * 2, 10); const i = Math.round(S.step); at(c, i === 1 ? 8 : 0, -6, i === 1 ? .93 : 1, () => MAKE[i](c, t, S));
}

// ---------- who is ordering: a home kitchen, a shop, or a distributor's truck ----------
const drop = (S, id, q, n, m) => q === Math.min(n, m) - 1 && S.dropId === id ? S.drop : 0;
let tags = []; const badge = (c, n, x, y) => tags.push([n, x, y]), badges = c => { for (const [n, x, y] of tags) if (n > 0) { o(c, RED, x, y, 17, 15); text(c, '×' + n, x, y + 2, 16, '#fff'); } tags = []; };
// a row of one pack: filled places, pale places for the rest, then the count
function row(c, S, id, x0, y, k, m, bx) {
  const n = S.order[id], p = PACKS[id], w = p.w * 2 * k + 5;
  for (let q = 0; q < m; q++) { const x = x0 + w / 2 + q * w; if (q < n) at(c, x, y - drop(S, id, q, n, m) * 60, k, () => bottle(c, p, 1, { cap: 1 })); else r(c, S.ghost, x - w / 2 + 3, y - p.h * k, w - 6, p.h * k, 4); }
  badge(c, n, bx ?? x0 + Math.min(n, m) * w + 4, y - Math.min(58, p.h * k));
}
const WHO = {
  shop(c, t, S) {
    S.ghost = 'rgba(255,255,255,.16)'; r(c, '#7e4a2a', -176, -284, 352, 284, 6); r(c, '#5f3519', -164, -272, 328, 264, 3);
    for (const [y, a] of [[-196, [['p200', -152, .5, 5], ['p500', 6, .42, 4]]], [-104, [['p1', -152, .34, 4], ['p5', 6, .335, 2]]], [-10, [['p15', -152, .35, 5]]]]) { r(c, 'rgba(255,214,140,.13)', -164, y - 74, 328, 74); for (const [id, x, k, m] of a) row(c, S, id, x, y, k, m); r(c, '#a8683c', -170, y, 340, 9, 2); r(c, '#c98a5a', -170, y, 340, 3, 1); }
    f(c, RED, 'M-184-284H184L172-308H-172Z'); for (let i = 0; i < 12; i++) f(c, i % 2 ? MILK : RED, `M${-184 + i * 30.67}-284h30.67v10q-15.3 16-30.67 0Z`);
  },
  home(c, t, S) {
    S.ghost = 'rgba(18,89,74,.2)'; r(c, '#bfe3d6', -180, -308, 360, 308, 8); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) r(c, (i + j) % 2 ? '#d3eee4' : '#cbe9de', -176 + i * 44.4, -172 + j * 30, 41, 27, 2);
    // window with a tulsi pot
    r(c, '#fff', 78, -300, 88, 98, 5); r(c, '#ffd98a', 85, -293, 74, 84, 2); o(c, '#fff3c9', 134, -268, 13); r(c, '#fff', 119, -293, 6, 84); r(c, '#fff', 72, -204, 100, 8, 3); f(c, '#c4622d', 'M90-226H114L110-204H94Z'); for (let i = 0; i < 7; i++) o(c, i % 2 ? '#3e9a3c' : '#5fb04a', 92 + (i % 4) * 7, -232 - Math.floor(i / 2) * 6, 7, 5, i);
    // wall shelf
    r(c, '#a8683c', -170, -192, 236, 9, 2); for (const x of [-150, 44]) f(c, '#7e4a2a', `M${x}-183h8l-3 16h-5Z`); row(c, S, 'p200', -164, -192, .56, 3); row(c, S, 'p500', -56, -192, .5, 3, 62);
    // counter: big packs left, stove right
    r(c, '#4a5560', -180, -84, 360, 12, 3); r(c, '#1f7a68', -180, -72, 360, 72, 3); for (let i = 0; i < 4; i++) { r(c, '#2b907b', -174 + i * 89, -66, 82, 58, 4); r(c, PALE, -146 + i * 89, -58, 26, 5, 2); }
    row(c, S, 'p1', -172, -84, .4, 2); row(c, S, 'p5', -84, -84, .4, 1); row(c, S, 'p15', -8, -84, .4, 1);
    r(c, '#2c2731', 78, -94, 92, 10, 3); for (let i = 0; i < 5; i++) { const H = 9 + Math.sin(t * 12 + i * 2) * 2 * S.live; f(c, '#3f7df2', `M${106 + i * 8}-94q-4-${(H * .6).toFixed(1)} 4-${H.toFixed(1)}q8 ${(H * .4).toFixed(1)} 4 ${H.toFixed(1)}Z`); } f(c, '#2c2731', 'M82-130Q88-104 124-104T166-130Z'); o(c, '#57505f', 124, -130, 42, 7); o(c, OIL, 124, -130, 34, 4.6); for (const x of [78, 170]) o(c, '#17121b', x, -127, 6, 4); if (S.live) smoke(c, 124, -134, t * .7, 4, 'rgba(255,255,255,.85)', .42);
  },
  dist(c, t, S) {
    const b = Math.sin(t * 9) * .8 * S.live; f(c, '#cfe6ee', 'M-180-60V-292Q-180-300-172-300H172Q180-300 180-292V-60Z'); f(c, '#b3d3de', 'M-180-60V-150H-120V-186H-60V-140H-4V-176H52V-128H120V-160H180V-60Z'); r(c, '#6d7780', -186, -34, 372, 34, 3); for (let i = 0; i < 6; i++) r(c, MILK, -170 + i * 64, -13, 32, 4, 1);
    at(c, 0, b, 1, () => {
      // load bed with one stack per pack
      const cols = ['p200', 'p500', 'p1', 'p5', 'p15'], col = { p200: '#d9a05c', p500: '#c98f50', p1: '#d9a05c', p5: '#c98f50' }; r(c, '#8a2416', -178, -90, 262, 32, 2);
      cols.forEach((id, i) => { const x = -176 + i * 51.6, n = S.order[id], tin = id === 'p15', H = tin ? 60 : 38, m = tin ? 3 : 5; for (let q = 0; q < m; q++) { const y = -89 - q * H; if (q >= n) { r(c, 'rgba(58,18,56,.1)', x + 2, y - H + 2, 46, H - 3, 3); continue; } const Y = y - drop(S, id, q, n, m) * 60; if (tin) at(c, x + 25, Y, .27, () => bottle(c, PACKS.p15, 1, { cap: 1 })); else { r(c, col[id], x + 1, Y - H + 1, 48, H - 1, 2); r(c, '#a8743c', x + 1, Y - H + 1, 48, 5); r(c, '#f0dcb4', x + 21, Y - H + 1, 8, H - 1); r(c, DARK, x + 5, Y - 26, 40, 17, 2); text(c, PACKS[id].vol, x + 25, Y - 16.5, 12.5, PALE); } } badge(c, n, x + 38, -93 - Math.min(n, m) * H); });
      for (let i = 0; i < 6; i++) r(c, RED, -180 + i * 53, -92, 5, 34, 1); r(c, RED, -180, -92, 268, 7, 2); r(c, RED, -180, -72, 268, 22, 2); text(c, 'पीलाबाद', -46, -60, 17, PALE);
      // cab
      f(c, OIL, 'M92-46V-170Q92-180 102-180H138Q148-180 152-170L166-116Q178-112 178-100V-46Z'); f(c, '#eaf7fa', 'M108-166H134Q139-166 141-160L152-118H108Z'); f(c, '#ffe08b', 'M92-108H176V-100H92Z'); r(c, DARK, 112, -94, 14, 4, 2); o(c, '#fff6df', 172, -80, 5, 9); r(c, '#4b2248', 88, -50, 94, 8, 2); f(c, RED, 'M96-180H142L136-190H102Z');
    });
    for (const x of [-124, 134]) at(c, x, -30, 1, () => { o(c, '#1f1a22', 0, 0, 25); o(c, '#c9d3d6', 0, 0, 13); for (let i = 0; i < 5; i++) o(c, '#6d7780', Math.cos(i * 1.257) * 8, Math.sin(i * 1.257) * 8, 2.2); });
  }
};
export function shop(c, t, S) { S.order = S.orders[S.shown]; WHO[S.shown](c, t, S); badges(c); }
