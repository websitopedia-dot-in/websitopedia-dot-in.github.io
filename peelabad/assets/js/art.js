// Drawing kit and pictures. Everything is flat 2D canvas; units are plain pixels, y goes down, ground is y = 0.
export const INK = '#17120c', BOARD = '#ffcf00', RUBY = '#b3122f', TAU = Math.PI * 2;
const cache = new Map();
const path = d => { let p = cache.get(d); if (!p) cache.set(d, p = new Path2D(d)); return p; };
export const f = (c, col, d) => { c.fillStyle = col; c.fill(path(d)); };
export const s = (c, col, w, d) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(path(d)); };
export const r = (c, col, x, y, w, h, q = 0) => { c.fillStyle = col; if (q) { c.beginPath(); c.roundRect(x, y, w, h, q); c.fill(); } else c.fillRect(x, y, w, h); };
export const o = (c, col, x, y, a, b = a, t = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), t, 0, TAU); c.fill(); };
export const ln = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
export const at = (c, x, y, k, fn, rot = 0) => { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(k, Math.abs(k)); fn(); c.restore(); };
export const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => { const h = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)); const A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const text = (c, t, x, y, size, col, w = 800) => { c.fillStyle = col; c.font = `${w} ${size}px "Anek Devanagari",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); };

// ---------- mustard ----------
export function bloom(c, x, y, a, rot, open = 1) {           // one flower: four petals in a cross
  c.save(); c.translate(x, y); c.rotate(rot);
  const w = a * lerp(.28, .62, open), l = a * lerp(.55, .62, open);
  for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); o(c, i % 2 ? '#ffd911' : '#ffe75a', 0, -l * open, w, a * .56); }
  o(c, '#d99a00', 0, 0, a * .2); c.restore();
}
const LEAF = 'M0 0C6-10 22-20 46-16C40-8 34-6 28-5C22 2 8 4 0 0Z';
const LOBE = 'M0 1L10 0C12-6 16-6 17-1C19-9 25-8 25-2C30-17 50-17 57-2C50 13 32 13 26 4C24 10 19 9 17 3C15 8 11 7 10 2Z';   // young mustard leaf, lobed at the stalk end
// stages: 0 bare, 1 seedling, 2 rosette, 3 tall and in bud, 4 in flower, 5 green pods, 6 ripe, 7 stubble. About 100 tall when grown.
function plant(c, st, v) {
  const R = i => rnd(i * 3.7 + v * 19 + st * 5);
  if (st === 1) { for (const k of [-1, 1]) at(c, 0, -5, k * .2, () => f(c, '#5fae3c', LEAF)); ln(c, '#4c8f34', 1.4, 0, 0, 0, -6); return; }
  if (st === 2) { for (let i = 0; i < 6; i++) at(c, 0, -3 - i * 1.6, (i % 2 ? -1 : 1) * (.55 + R(i) * .25), () => f(c, i % 3 ? '#3f8f3a' : '#5fae3c', LEAF), (i % 2 ? 1 : -1) * R(i) * .5); return; }
  if (st === 7) { for (let i = 0; i < 4; i++) ln(c, i % 2 ? '#d9ab55' : '#b9853a', 2.2, -7 + i * 5, 0, -8 + i * 5 + R(i) * 4, -9 - R(i + 4) * 7); return; }
  const stem = st === 6 ? '#c99538' : st === 5 ? '#6d9d3a' : '#4b8f3c', H = st === 3 ? 74 : 92;
  c.lineCap = 'round';
  const tips = [[R(1) * 8 - 4, -H], [-15 - R(2) * 6, -H * .84], [14 + R(3) * 7, -H * .88], [-8, -H * .66], [9, -H * .7]];
  for (const [x, y] of tips) { c.strokeStyle = stem; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * .1, y * .45, x, y); c.stroke(); }
  if (st < 6) for (let i = 0; i < 5; i++) at(c, 0, -8 - i * 9, (i % 2 ? -1 : 1) * (.62 - i * .06), () => f(c, i % 2 ? '#2f7a37' : '#46943c', LEAF), (i % 2 ? 1 : -1) * .2);
  tips.forEach(([x, y], t) => {
    if (st === 3) for (let i = 0; i < 5; i++) o(c, i % 2 ? '#9cc544' : '#7fb13a', x + (R(i + t) - .5) * 7, y - R(i + t * 3) * 7, 2.6);
    if (st === 4) { for (let i = 0; i < 9; i++) { const a = R(i + t * 9) * TAU, q = 3 + R(i * 2 + t) * 8; o(c, i % 3 ? '#ffd911' : '#fff07c', x + Math.cos(a) * q, y + Math.sin(a) * q * .8 + 2, 4.1, 3.4); } o(c, '#b6c93a', x, y - 5, 2.4); }
    if (st >= 5) { const col = st === 6 ? ['#e2b352', '#c8923a'] : ['#8dbb45', '#6d9d3a']; for (let i = 0; i < 6; i++) { const k = i % 2 ? 1 : -1, yy = y + i * 7; ln(c, col[i % 2], 2.6, x * (1 - i * .09), yy + 4, x * (1 - i * .09) + k * 8, yy - 7); } if (st === 5 && t < 2) for (let i = 0; i < 3; i++) o(c, '#ffd911', x + i * 3 - 3, y - 3, 2.8); }
  });
}
export function makeSprites(px) {                             // each stage painted once, then stamped many times
  const mk = (w, h, fn) => { const k = document.createElement('canvas'); k.width = Math.ceil(w * px); k.height = Math.ceil(h * px); const c = k.getContext('2d'); c.scale(px, px); fn(c); k.w = w; k.h = h; return k; };
  const one = [], strip = [];
  for (let st = 0; st < 8; st++) {
    one[st] = st ? [0, 1, 2].map(v => mk(96, 112, c => { c.translate(48, 110); plant(c, st, v); })) : null;
    strip[st] = mk(480, 60, c => {                            // a dense far row, 480 long
      if (!st) { for (let i = 0; i < 60; i++) o(c, i % 2 ? '#7d4529' : '#b87049', rnd(i) * 480, 57 - rnd(i + 7) * 5, 5, 1.8); return; }
      for (let i = 0; i < 66; i++) { const x = i * 7.4 + rnd(i) * 4, k = .34 + rnd(i + 3) * .1; for (const q of [-480, 0, 480]) at(c, x + q, 60, k, () => plant(c, st, i % 3)); }
    });
  }
  return { one, strip };
}
export function bigStalk(c, t, open, sway) {                  // close-up of flowering tops, about 270 tall
  const st = [[-62, -196, .84], [2, -262, 1], [66, -214, .9], [-24, -150, .7], [34, -140, .66]];
  c.lineCap = 'round';
  st.forEach(([x, y, k], n) => {
    const sw = Math.sin(t * 1.1 + n) * sway * 5, X = x + sw;
    c.strokeStyle = n < 3 ? '#4b8f3c' : '#3b7d35'; c.lineWidth = 6 * k; c.beginPath(); c.moveTo(n * 2 - 4, 0); c.quadraticCurveTo(x * .15, y * .55, X, y); c.stroke();
  });
  for (let i = 0; i < 7; i++) at(c, (i % 2 ? -3 : 3), -18 - i * 19, (i % 2 ? -1 : 1) * (1.9 - i * .17), () => { f(c, i % 2 ? '#2f7a37' : '#46943c', LEAF); s(c, '#7fbb58', 1, 'M2-1C14-10 26-13 40-14'); }, (i % 2 ? 1 : -1) * (.1 + i * .03));
  st.forEach(([x, y, k], n) => {
    const X = x + Math.sin(t * 1.1 + n) * sway * 5;
    for (let i = 0; i < 6; i++) ln(c, '#6d9d3a', 3 * k, X * (1 - i * .03), y + 62 * k + i * 11 * k, X * (1 - i * .03) + (i % 2 ? 1 : -1) * 20 * k, y + 44 * k + i * 11 * k);
    for (let i = 0; i < 17; i++) { const a = i * 2.4, q = (6 + i * 1.9) * k; bloom(c, X + Math.cos(a) * q, y + 6 * k + Math.sin(a) * q * .8 + i * .9 * k, 10.5 * k, a, cl(open * 1.5 - rnd(i + n * 7) * .5, .12, 1)); }
    for (let i = 0; i < 6; i++) o(c, i % 2 ? '#a9c93f' : '#c3d957', X + (rnd(i + n) - .5) * 13 * k, y - 3 * k - rnd(i * 2) * 8 * k, 4 * k, 5 * k);
  });
}
export function podStalk(c, t, pct, sway, still) {            // slender pods on three branches; pct of them have turned
  c.lineCap = 'round'; const sw = Math.sin(t) * sway * 4, main = pct > 80 ? '#bd8733' : pct > 40 ? '#a4a03c' : '#5f963a', P = 'M14 0C22-4.6 46-5 60-2.4L76 0L60 2.4C46 5 22 4.6 14 0Z';
  const br = [[0, 0, -2, -130, sw, -268, 13, 1], [0, -52, -40, -96, -74 + sw, -196, 7, .86], [0, -66, 42, -108, 72 + sw, -206, 7, .86]]; let id = 0;
  for (const [x0, y0, cx, cy, x1, y1, n, k] of br) {
    c.strokeStyle = main; c.lineWidth = 6.4 * k; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
    for (let i = 0; i < n; i++, id++) {
      const q = lerp(n > 9 ? .38 : .34, .98, i / (n - 1)), e = 1 - q, x = e * e * x0 + 2 * e * q * cx + q * q * x1, y = e * e * y0 + 2 * e * q * cy + q * q * y1, d = i % 2 ? 1 : -1, turned = i < Math.round(pct / 100 * n), split = pct === 100 && id % 3 === 0;
      c.save(); c.translate(x, y); c.scale(d, 1); c.rotate(-.78 - q * .2 + Math.sin(t * 1.3 + id) * .025 * sway); const z = k * lerp(1.02, .74, q); c.scale(z, z); ln(c, main, 2.6, 0, 0, 15, 0);
      if (split) { c.save(); c.rotate(-.2); f(c, '#f0c65c', 'M14 0C22-8 46-8 62-4L74-2C48-1 24-1 14 0Z'); c.restore(); c.save(); c.rotate(.2); f(c, '#c8923a', 'M14 0C22 8 46 8 62 4L74 2C48 1 24 1 14 0Z'); c.restore(); ln(c, '#fff0c4', 1.6, 14, 0, 68, 0); }
      else { f(c, turned ? '#f0bf4a' : '#7fae3c', P); for (let j = 0; j < 6; j++) o(c, turned ? '#c98f2e' : '#5f963a', 23 + j * 6.6, 0, 1.9, 2.3); }
      c.restore();
      if (split && !still) for (let j = 0; j < 3; j++) { const v = (t * .55 + rnd(id * 3 + j)) % 1; o(c, '#4a2a16', x + d * (26 + j * 7 + v * 12), y - 40 + v * v * (-y + 38), 3.2); }
    }
  }
  if (pct === 100) for (let i = 0; i < 60; i++) o(c, i % 3 ? '#4a2a16' : '#7a4a22', (rnd(i) - .5) * 230, -rnd(i + 5) * 5, 3.2, 2.8);
}
export function sheaf(c) { for (let i = -6; i <= 6; i++) { ln(c, i % 2 ? '#dcae50' : '#c8923a', 4, i * 3, -34, i * 5.4, 0); ln(c, i % 2 ? '#efc868' : '#d9a545', 4, i * 3, -34, i * 6.4, -76 + Math.abs(i) * 2); } r(c, RUBY, -20, -38, 40, 7, 3); }

// ---------- people (about 100 tall) ----------
export function person(c, p, t = 0) {
  c.lineCap = 'round'; c.lineJoin = 'round'; const sk = p.skin || '#a86b43', bob = Math.sin(t * 2 + (p.ph || 0)) * .6;
  if (p.skirt) f(c, p.leg, 'M-11-46L11-46L18-2L-18-2Z'); else if (p.dhoti) { f(c, '#fff8e6', 'M-11-48L11-48L13-12L3-12L0-30L-3-12L-13-12Z'); ln(c, sk, 5, -7, -12, -7, -2); ln(c, sk, 5, 7, -12, 7, -2); } else { ln(c, p.leg, 9, -5, -46, -6, -4); ln(c, p.leg, 9, 5, -46, 6, -4); }
  o(c, INK, -8, -1, 6, 2.6); o(c, INK, 8, -1, 6, 2.6);
  c.save(); c.translate(0, bob);
  const [ax, ay, bx, by] = p.arms || [-19, -46, 19, -46];
  ln(c, p.top, 8, -10, -72, lerp(-10, ax, .5) - 3, lerp(-72, ay, .5)); ln(c, sk, 6, lerp(-10, ax, .5) - 3, lerp(-72, ay, .5), ax, ay);
  r(c, p.top, -13, -80, 26, 38, 9); if (p.vest) { r(c, p.vest, -13, -78, 9, 35, 4); r(c, p.vest, 4, -78, 9, 35, 4); }
  r(c, sk, -4, -86, 8, 9, 2); o(c, sk, 0, -93, 9.5, 10.5);
  if (p.turban) { f(c, p.turban, 'M-12-95C-13-109 13-110 12-95C6-99-6-99-12-95Z'); s(c, 'rgba(0,0,0,.18)', 1.4, 'M-11-98C-4-105 6-105 11-99M-8-103C-2-107 5-107 9-103'); }
  else if (p.scarf) { f(c, p.scarf, 'M-11-88C-14-108 14-108 11-88L14-72L6-80C9-90 6-99 0-99C-6-99-9-90-6-80L-14-72Z'); }
  else f(c, INK, 'M-10-93C-11-106 11-107 10-93C8-99-5-100-10-93Z');
  if (p.face !== 0) { o(c, INK, 3.2, -93, 1.2); o(c, INK, -3.6, -93, 1.2); if (p.sad) (s(c, INK, 2.4, 'M-6-86.5Q-4-90 0-89Q4-90 6-86.5'), s(c, INK, 1.1, 'M-2.4-84Q0-85.8 2.4-84')); else if (p.tache) (s(c, INK, 2.4, 'M-6-90.5Q-4-87 0-88.6Q4-87 6-90.5'), s(c, INK, 1.1, 'M-2.4-85.6Q0-84.2 2.4-85.6')); else s(c, INK, 1.2, 'M-3-88Q0-86 3-88'); }
  ln(c, p.top, 8, 10, -72, lerp(10, bx, .5) + 3, lerp(-72, by, .5)); ln(c, sk, 6, lerp(10, bx, .5) + 3, lerp(-72, by, .5), bx, by);
  c.restore();
}
// ---------- packs ----------
export function bottle(c) { r(c, '#0e7c6b', -5, -41, 10, 7, 2); f(c, '#f5b700', 'M-4-34H4V-30C10-27 11-22 11-18V-3Q11 0 8 0H-8Q-11 0-11-3V-18C-11-22-10-27-4-30Z'); r(c, '#fff8d8', -11, -19, 22, 11); r(c, RUBY, -11, -15, 22, 3); r(c, 'rgba(255,255,255,.55)', -8, -26, 3, 6, 1.5); }
export function tin(c) { r(c, '#dfe5e2', -16, -42, 32, 42, 2); r(c, BOARD, -16, -35, 32, 28); o(c, RUBY, 0, -21, 9); for (let i = 0; i < 4; i++) o(c, '#ffe75a', Math.cos(i * TAU / 4) * 4, -21 + Math.sin(i * TAU / 4) * 4, 3); r(c, '#aeb8b4', -16, -42, 32, 3); s(c, '#7d8884', 2, 'M-7-42Q0-50 7-42'); r(c, 'rgba(255,255,255,.35)', -13, -39, 4, 37); }
export function sack(c) { f(c, '#d8b27a', 'M-19 0C-24-14-20-34-13-42L-15-48L15-48L13-42C20-34 24-14 19 0Z'); f(c, '#c39a5d', 'M8-42C15-34 19-14 14 0H19C24-14 20-34 13-42Z'); ln(c, RUBY, 3, -13, -42, 13, -42); o(c, '#4a2a16', -3, -20, 7); o(c, '#7a4a22', -5, -22, 2.4); }
export const PACK = { bottle, tin, sack };
export function beeBox(c, col) { r(c, INK, -20, -4, 5, 4); r(c, INK, 15, -4, 5, 4); r(c, col, -24, -36, 48, 32, 2); r(c, 'rgba(0,0,0,.16)', -24, -20, 48, 3); r(c, '#fff8e6', -27, -42, 54, 7, 2); r(c, INK, -10, -10, 20, 4, 2); }
export function bee(c, t) { const w = Math.abs(Math.sin(t * 40)); o(c, 'rgba(255,255,255,.85)', -1, -5, 3.4, 2 + w * 4, -.4); o(c, 'rgba(255,255,255,.7)', 3, -5, 3, 2 + w * 4, .4); o(c, '#f2a300', 0, 0, 6.4, 4.2); r(c, INK, -1.6, -4, 2.2, 8, 1); r(c, INK, 2.4, -3.4, 1.8, 6.8, 1); o(c, INK, -5.6, 0, 2.6); }

// ---------- the train, nose at x = 0, running to the right ----------
export const LOCO = 172, WAG = 128;
const wheel = (c, x, a, R = 11) => { o(c, '#2b2622', x, -R, R); o(c, '#8d8a84', x, -R, R * .66); o(c, '#2b2622', x, -R, R * .28); c.save(); c.translate(x, -R); c.rotate(a); ln(c, '#2b2622', 2.4, -R * .6, 0, R * .6, 0); ln(c, '#2b2622', 2.4, 0, -R * .6, 0, R * .6); c.restore(); };
export function loco(c, a, wire, lamp) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  ln(c, '#3a3a40', 3, -112, -72, -96, wire * .55 - 34, -110, wire + 1); ln(c, '#3a3a40', 3.4, -124, wire + 1, -96, wire + 1);
  r(c, '#7e0d22', -150, -76, 118, 8, 3); r(c, '#5d6066', -142, -80, 22, 5, 2); r(c, '#5d6066', -84, -80, 34, 5, 2);
  f(c, RUBY, 'M-168-18V-60Q-168-70-158-70H-34Q-22-70-14-52L-6-36Q-3-30-3-18Z'); f(c, '#8f0d25', 'M-168-26H-4L-3-14H-168Z');
  f(c, '#fff3cf', 'M-168-46H-11L-7-38H-168Z'); f(c, '#bfeef0', 'M-40-63H-30Q-24-63-19-52L-17-48H-40Z'); f(c, '#e9fbfb', 'M-34-63H-31L-39-50V-56Z'); r(c, '#bfeef0', -160, -63, 15, 14, 2);
  for (let i = 0; i < 5; i++) r(c, '#8f0d25', -132 + i * 16, -64, 10, 13, 2);
  text(c, 'पीलाबाद', -92, -41.5, 11, INK); o(c, '#fff', -9, -28, 4.2); o(c, lamp ? '#fff3a0' : '#e8dcae', -9, -28, 3);
  r(c, '#3a3a40', -172, -20, 172, 6, 2); f(c, '#3a3a40', 'M-10-14H2L-6-4H-14Z');
  for (const x of [-148, -122, -52, -26]) wheel(c, x, a); r(c, '#3a3a40', -156, -15, 42, 5, 2); r(c, '#3a3a40', -60, -15, 42, 5, 2);
}
export function wagon(c, a, cargo, col = '#0e7c6b') {          // open wagon, right end at x = 0
  r(c, '#3a3a40', -132, -20, 134, 5, 2); if (cargo) cargo();
  r(c, col, -122, -44, 114, 26, 3); for (let i = 0; i < 7; i++) r(c, 'rgba(0,0,0,.2)', -118 + i * 17.4, -44, 3, 26); r(c, 'rgba(255,255,255,.22)', -122, -44, 114, 4, 2);
  for (const x of [-104, -84, -46, -26]) wheel(c, x, a, 10);
}
export const BED = [-114, -44, 98];                           // wagon floor: left, top edge, length

// ---------- things beside the line ----------
export function bitora(c) {                                   // stack of dung cakes, thatched and patterned
  f(c, '#8a5a38', 'M-34 0L-30-40Q0-76 30-40L34 0Z'); f(c, '#c99a55', 'M-38-34Q0-90 38-34Q0-46-38-34Z'); for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j % 2; i++) o(c, j % 2 ? '#a06c45' : '#6f4529', -25 + i * 10 + (j % 2) * 5, -8 - j * 10, 4.4, 3.4);
}
export function house(c, v = 0) { r(c, v ? '#f3c9a8' : '#fff1dc', -46, -50, 92, 50); r(c, v ? '#1f8a8a' : '#c65a36', -52, -58, 104, 9, 2); r(c, v ? '#7e0d22' : '#1f6f78', -10, -34, 20, 34, 2); r(c, '#3a2a20', 20, -36, 15, 14, 1); r(c, '#3a2a20', -36, -36, 15, 14, 1); if (v) ln(c, '#7a5a3a', 3, 34, -58, 34, -74, 44, -74); }
export function tree(c, v = 0) { c.lineCap = 'round'; ln(c, '#5c3d28', 9, 0, 0, 2, -44); ln(c, '#5c3d28', 5, 1, -30, -18, -56); const g = v ? ['#2b6f45', '#3f8f52'] : ['#1f5f47', '#2f7d57']; for (const [x, y, q] of [[-26, -62, 24], [22, -60, 26], [-2, -84, 30], [-14, -58, 20]]) o(c, g[0], x, y, q, q * .86); for (const [x, y, q] of [[-28, -70, 14], [18, -70, 15], [-6, -96, 18]]) o(c, g[1], x, y, q, q * .7); }
export function chimney(c, t, dark) { f(c, '#a8462f', 'M-9 0L-6-120H6L9 0Z'); r(c, '#fff1dc', -7, -112, 14, 6); r(c, '#fff1dc', -7.4, -98, 15, 5); for (let i = 0; i < 5; i++) { const q = (t * .12 + i / 5) % 1; c.globalAlpha = (1 - q) * .5; o(c, dark ? '#c9d6dd' : '#fff', 6 + q * 60, -124 - q * 34, 6 + q * 16, 5 + q * 10); } c.globalAlpha = 1; }
export function glassworks(c, t, dark) { at(c, -36, 0, 1, () => chimney(c, t, dark)); at(c, 30, 0, .8, () => chimney(c, t + 3, dark)); r(c, '#c65a36', -58, -34, 116, 34); f(c, '#7e2f1e', 'M-62-34L-40-50L-18-34L4-50L26-34L48-50L62-34Z'); for (let i = 0; i < 4; i++) { r(c, '#ffb52e', -48 + i * 26, -24, 14, 24, 7); } }
export function tank(c) { ln(c, '#7f8a88', 4, -16, 0, -12, -66); ln(c, '#7f8a88', 4, 16, 0, 12, -66); ln(c, '#7f8a88', 3, -15, -30, 14, -30); f(c, '#e8f1ee', 'M-24-66H24V-94Q0-108-24-94Z'); r(c, '#1f8a8a', -24, -80, 48, 6); }
const BANG = ['#d4143c', '#0e8f7a', '#7a2ea0', '#f08a00', '#1f62c4'];
export function cyclist(c, t, move) {                         // a seller with glass bangles strung on the cycle
  c.lineCap = 'round'; const a = t * 5 * move; for (const x of [-24, 24]) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(x, -17, 16, 0, TAU); c.stroke(); for (let i = 0; i < 3; i++) { const q = a + i * TAU / 6; ln(c, '#77706a', 1, x - Math.cos(q) * 15, -17 - Math.sin(q) * 15, x + Math.cos(q) * 15, -17 + Math.sin(q) * 15); } }
  ln(c, RUBY, 4, -24, -17, -6, -20, 16, -42, -12, -42, -6, -20); ln(c, INK, 3, 24, -17, 16, -48, 24, -50); ln(c, INK, 3, -12, -42, -13, -48); ln(c, INK, 5, -19, -49, -7, -49);
  const k = Math.sin(a) * 6; ln(c, '#fff8e6', 7, -10, -52, 3, -36 + k * .5, -4 + k * .3, -18 + k); ln(c, '#2d5f9a', 14, -9, -56, 1, -76); ln(c, '#a86b43', 5, 0, -74, 10, -60, 20, -51); o(c, '#a86b43', 6, -88, 7.6, 8.4); f(c, '#e8562a', 'M-4-89C-5-101 17-101 15-89C9-93 2-93-4-89Z');
  ln(c, '#5c3d28', 3, -48, -48, -14, -48); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { c.strokeStyle = BANG[(j + i) % 5]; c.lineWidth = 2.3; c.beginPath(); c.ellipse(-46 + j * 9.4, -43 + i * 4.4, 4.6, 7, 0, 0, TAU); c.stroke(); }
}
export function sarus(c, t, dip = 0, fly = 0) {               // the tall grey crane with a red head, about 150 tall
  c.lineCap = 'round'; c.lineJoin = 'round'; const g = '#a9b4bd', d = '#7f8c97';
  if (fly) { const w = Math.sin(t * 7); ln(c, '#c9707a', 3.4, -34, 4, -78, 10); ln(c, g, 6, 22, -4, 62, -10); o(c, '#d4143c', 66, -11, 7, 5); ln(c, '#e8e2cf', 3, 72, -11, 86, -10); o(c, g, -4, 0, 32, 12); c.save(); c.translate(-2, -4); f(c, d, `M-18 0L16 0L${6} ${-w * 58}L-24 ${-w * 66}Z`); f(c, '#3e464e', `M${6} ${-w * 58}L-24 ${-w * 66}L-20 ${-w * 78}L-4 ${-w * 76}Z`); c.restore(); return; }
  ln(c, '#c9707a', 3.4, -4, -58, -8, -30, -4, 0, 6, 0); ln(c, '#c9707a', 3.4, 8, -58, 10, -30, 6, 0, 16, 0);
  f(c, g, 'M-44-52C-30-86 18-92 30-70C28-54-4-48-18-50C-28-48-36-46-44-52Z'); f(c, d, 'M-46-48C-36-70-8-74 8-66C2-54-20-50-46-48Z'); f(c, '#3e464e', 'M-50-44C-44-54-34-56-24-54C-32-48-40-44-50-44Z');
  const hx = lerp(40, 66, dip), hy = lerp(-142, -34, dip), mx = lerp(38, 62, dip), my = lerp(-104, -92, dip); c.strokeStyle = '#c3ccd3'; c.lineWidth = 8; c.beginPath(); c.moveTo(22, -72); c.quadraticCurveTo(mx, my, hx, hy); c.stroke();
  c.strokeStyle = '#d4143c'; c.lineWidth = 8.6; c.beginPath(); c.moveTo(lerp(39.6, 65.4, dip), lerp(-126, -50, dip)); c.lineTo(hx, hy); c.stroke(); o(c, '#d4143c', hx + 2, hy, 7, 6); o(c, '#c9d6cc', hx + 2, hy - 3.4, 4.6, 2.6); o(c, INK, hx + 4, hy - .4, 1.3); const ba = lerp(.12, 1.25, dip); ln(c, '#d8d0b4', 3.4, hx + 7, hy + 1, hx + 7 + Math.cos(ba) * 19, hy + 1 + Math.sin(ba) * 19);
}
export function parrot(c, t) { const w = Math.sin(t * 16); f(c, '#1f9a4a', 'M12 0C6-7-10-6-16 0L-40 3L-16 5C-8 8 8 6 12 0Z'); f(c, '#37b85c', `M4-2L-10 0L-12 ${-w * 22}Z`); o(c, '#37b85c', 11, -2, 5.6, 5); o(c, RUBY, 17, -1, 3, 2.6); }

// ---------- scenes, one per station. Box is 360 wide, 300 high, base centre at 0,0 ----------
const mound = (c, w, col = '#a9653f') => { o(c, col, 0, 2, w, 13); };
export function stationHouse(c, t, S) {
  mound(c, 190, '#b87049'); r(c, '#e3d2b0', -176, -12, 352, 14, 2); r(c, '#c9b58e', -176, -3, 352, 6);
  c.save(); c.translate(-62, -12); c.scale(1.02, 1.02);
  r(c, '#c4502f', -110, -96, 206, 96); for (let j = 0; j < 9; j++) r(c, 'rgba(120,34,16,.22)', -110, -90 + j * 11, 206, 2);
  f(c, '#7e2f1e', 'M-124-96L-104-132H90L110-96Z'); r(c, '#fff1dc', -124, -98, 234, 6, 2); f(c, '#c4502f', 'M-38-98V-146L-7-172L24-146V-98Z'); f(c, '#7e2f1e', 'M-46-142L-7-178L32-142L24-140L-7-166L-38-140Z');
  o(c, '#fff8e6', -7, -134, 16); s(c, INK, 2.4, 'M-7-150A16 16 0 1 0-6.9-150Z'); const q = t * .05; ln(c, INK, 2.6, -7, -134, -7 + Math.sin(2.2 + q / 12) * 8, -134 - Math.cos(2.2 + q / 12) * 8); ln(c, INK, 1.8, -7, -134, -7 + Math.sin(q) * 12, -134 - Math.cos(q) * 12);
  for (let i = 0; i < 4; i++) { const x = -86 + i * 52; f(c, '#fff1dc', `M${x - 21} 0V-46A21 21 0 0 1 ${x + 21}-46V0Z`); f(c, i === 1 ? '#0e5c52' : '#4a1c12', `M${x - 15} 0V-46A15 15 0 0 1 ${x + 15}-46V0Z`); }
  c.restore();
  if (!S.gone) { at(c, 122, -10, .96, () => sarus(c, t, S.still ? 0 : cl(Math.sin(t * .5) * 2 - .9))); at(c, 66, -8, -.8, () => sarus(c, t, S.still ? .9 : cl(Math.sin(t * .5 + 2.4) * 2 - .7))); }
}
export function sowScene(c, t, S) {
  const gap = S.gap, n = gap === 5 ? 21 : gap === 15 ? 8 : 4, w = 320, g = S.grow, step = gap === 5 ? 15.2 : gap === 15 ? 42 : 84;
  f(c, '#8a4f31', 'M-176-70H176L170 6H-170Z'); f(c, '#6f3c24', 'M-173-30H173L170 6H-170Z'); r(c, '#b87049', -176, -76, 352, 9, 4); for (let i = 0; i < 26; i++) o(c, i % 2 ? '#a9653f' : '#5b2f1b', -160 + rnd(i) * 320, -58 + rnd(i + 9) * 52, 5, 3);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step, k = (gap === 5 ? .92 : gap === 15 ? 1.02 : 1.24) * g * (.94 + rnd(i) * .12), thin = gap === 5 ? .42 : 1;
    c.lineCap = 'round'; c.strokeStyle = '#f0d9b0'; c.lineWidth = 2.6 * thin; const D = (gap === 5 ? 20 : 46) * g; c.beginPath(); c.moveTo(x, -70); c.quadraticCurveTo(x + 2, -70 + D * .6, x - 1, -70 + D); if (thin === 1) for (const q of [-1, 1]) { c.moveTo(x, -70 + D * .3); c.lineTo(x + q * 11 * g, -70 + D * .62); } c.stroke();
    c.save(); c.translate(x, -73); c.rotate(gap === 5 ? (rnd(i + 4) - .5) * .3 : Math.sin(t + i) * .015 * S.sway); c.scale(k * thin, k);
    if (gap === 5) { ln(c, '#8fae4a', 3.4, 0, 0, 0, -40); for (const q of [-1, 1]) at(c, 0, -36, q * .5, () => f(c, '#a9bf55', LOBE), -q * .5); }
    else [[-1.32, .62], [1.3, .6], [-1.0, .82], [.98, .84], [-.62, .9], [.6, .88], [-.24, .74], [.2, .7]].forEach(([q, z], j) => { c.save(); c.rotate(q); c.translate(0, -2); c.rotate(-TAU / 4); const e = z * (gap === 15 ? .78 : .84); c.scale(e, e); f(c, ['#2f7a37', '#3f8f3a', '#54a344'][j % 3], LOBE); ln(c, '#a7d37c', 1.6, 6, 0, 48, -1.4); c.restore(); });
    c.restore();
    if (gap === 30 && i < n - 1) for (let j = 0; j < 8; j++) ln(c, j % 2 ? '#8a7a35' : '#6f7a35', 3, x + step / 2 - 9 + j * 2.6, -73, x + step / 2 - 21 + j * 6, -73 - (26 + rnd(i * 7 + j) * 22) * g);
  }
  const L = step, x0 = -(n - 1) / 2 * step + step * (gap === 5 ? 10 : gap === 15 ? 3 : 1); ln(c, '#fff', 3, x0, -10, x0 + L, -10); ln(c, '#fff', 3, x0, -17, x0, -3); ln(c, '#fff', 3, x0 + L, -17, x0 + L, -3); text(c, gap + ' cm', x0 + L / 2, gap === 5 ? -28 : -24, 17, '#fff');
}
export function bloomScene(c, t, S) {
  mound(c, 170, '#8a4f31'); at(c, 112, 2, 1.05, () => beeBox(c, '#2d8fc4')); at(c, 164, 8, .9, () => beeBox(c, '#f07a4a')); at(c, -26, 4, 1.08, () => bigStalk(c, t, S.open, S.sway));
  for (let i = 0; i < 22; i++) { const v = cl(S.bees * 22 - i); if (v <= 0) continue; const p = S.still ? i * .37 : t * (.16 + rnd(i) * .1) + rnd(i * 2), q = (Math.sin(p * TAU) + 1) / 2, tx = [-94, -24, 46, -50, 10][i % 5], ty = [-206, -276, -226, -160, -150][i % 5]; const x = lerp(112 + rnd(i) * 40, tx, q) + Math.sin(t * 3 + i) * 7 * S.sway, y = lerp(-20, ty, q) - Math.sin(q * Math.PI) * 50 + Math.cos(t * 4 + i * 2) * 6 * S.sway; at(c, x, y, (Math.cos(p * TAU) > 0 ? 1 : -1) * (1.05 + rnd(i) * .3) * v, () => bee(c, S.still ? 1 : t + i)); }
}
export function cutScene(c, t, S) {
  mound(c, 172, '#c08a4a'); const p = S.pct, v = S.cutK;
  at(c, -44, 2, 1.04, () => podStalk(c, t, p, S.sway, S.still)); if (v > .01) { at(c, 62, 4, v * 1.05, () => sheaf(c)); at(c, 150, 6, v * .95, () => sheaf(c)); }
  at(c, 106, 2, 1.55, () => { person(c, { top: '#fff8e6', dhoti: 1, turban: '#e8562a', tache: 1, sad: p === 100, vest: '#1f8a8a', arms: p === 75 ? [-24, -62 + Math.sin(t * 4) * 8 * S.sway, 19, -46] : p === 100 ? [-16, -96, 16, -96] : [-19, -46, 19, -46] }, S.still ? 0 : t); if (p === 75) c.translate(-24, -62 + Math.sin(t * 4) * 8 * S.sway), ln(c, '#5c3d28', 4, 2, 4, -4, -4), s(c, '#e4ebe9', 4, 'M-4-4C-20-8-26-26-12-34'); });
}
export function pressScene(c, t, S) {
  const oil = S.oil, cake = S.cake, a = S.still ? .6 : t * 2.4; mound(c, 186, '#5b3a4a');
  r(c, '#3a3a40', -120, -92, 12, 92, 2); r(c, '#3a3a40', 52, -92, 12, 92, 2); r(c, '#55555d', -132, -10, 208, 10, 2);
  // drive wheel and belt
  ln(c, '#2b2622', 5, -146, -128, -150, -34); ln(c, '#2b2622', 5, -112, -128, -132, -34); o(c, '#0e5c52', -140, -30, 17); at(c, -129, -128, 1, () => { o(c, RUBY, 0, 0, 30); o(c, '#2b2622', 0, 0, 21); for (let i = 0; i < 4; i++) ln(c, RUBY, 5, 0, 0, Math.cos(a + i * TAU / 4) * 26, Math.sin(a + i * TAU / 4) * 26); o(c, '#fff3cf', 0, 0, 6); });
  // hopper full of seed
  f(c, '#cfd8d6', 'M-98-236H2L-28-160H-68Z'); f(c, '#3f2415', `M${-92 + S.seedK * 0}-${222}H-4L-29-162H-67Z`); for (let i = 0; i < 34; i++) { const y = -220 + ((rnd(i) * 56 + (S.still ? 0 : t * 14)) % 56), q = 1 - (y + 220) / 72, x = -48 + (rnd(i + 5) - .5) * 80 * q; o(c, i % 3 ? '#6b4022' : '#a06a34', x, y, 3.4); } r(c, '#eef3f1', -102, -240, 108, 7, 3);
  // barrel cut open, screw turning
  r(c, '#8b9896', -106, -162, 176, 62, 10); r(c, '#2b2622', -98, -154, 160, 46, 6); c.save(); c.beginPath(); c.rect(-98, -154, 160, 46); c.clip(); r(c, '#d9e1df', -98, -136, 160, 10); for (let i = -1; i < 9; i++) { const x = -98 + ((i * 22 + a * 11) % 198); f(c, i % 2 ? '#b7c3c0' : '#dfe7e5', `M${x.toFixed(1)}-154q14 22 0 46h9q14-24 0-46Z`); } for (let i = 0; i < 30; i++) { const q = (rnd(i) + (S.still ? 0 : t * .12)) % 1; o(c, q > .6 ? '#b98a2c' : '#6b4022', -96 + q * 156, -150 + rnd(i + 3) * 38, 3); } c.restore();
  // oil: drips to the tray, one stream to the jar
  for (let i = 0; i < 7; i++) { const q = S.still ? .5 : (t * 1.2 + i * .31) % 1; o(c, '#ffc400', -88 + i * 22, -98 + q * 26, 2.6, 4.2); } f(c, '#ffc400', 'M-100-74H56L20-66H-60Z'); f(c, '#cfd8d6', 'M-104-78H60L18-62H-62Z'); f(c, '#ffc400', 'M-96-76H52L30-70H-74Z');
  const lv = oil * 88; f(c, 'rgba(214,255,248,.55)', 'M-64-6V-44Q-64-52-54-52H8Q18-52 18-44V-6Q18 0 12 0H-58Q-64 0-64-6Z'); const top = -4 - lv * .5; c.save(); c.beginPath(); c.roundRect(-60, -50, 74, 46, 5); c.clip(); c.fillStyle = '#ffc400'; c.beginPath(); c.moveTo(-60, 0); for (let x = -60; x <= 14; x += 6) c.lineTo(x, top + Math.sin(x * .12 + t * 3) * 1.4 * S.sway); c.lineTo(14, 0); c.fill(); c.restore(); r(c, '#ffc400', -26, -66, 6, 66 + top + 2, 3); r(c, 'rgba(255,255,255,.7)', -58, -44, 5, 32, 2.5); r(c, '#0e7c6b', -66, -56, 86, 5, 2);
  // cake falls at the far end
  f(c, '#8b9896', 'M68-146L88-138L92-120L68-114Z'); if (!S.still) for (let i = 0; i < 5; i++) { const q = (t * .9 + i / 5) % 1; c.save(); c.translate(92 + q * 22, -124 + q * q * (118 - cake * 46)); c.rotate(q * 5 + i); r(c, '#a8783a', -7, -3, 14, 6, 1); c.restore(); } const h = 14 + cake * 52, w = 34 + cake * 32; c.save(); c.translate(120, 0); f(c, '#8f6230', `M${-w} 0Q${-w * .5} ${-h} 0 ${-h}Q${w * .5} ${-h} ${w} 0Z`); for (let i = 0; i < 26; i++) { const x = (rnd(i) - .5) * w * 1.7, m = h * (1 - (x / w) ** 2) * .9; c.save(); c.translate(x, -rnd(i + 8) * m); c.rotate(rnd(i) * 3); r(c, i % 2 ? '#b98a48' : '#7a5126', -6, -2.6, 12, 5, 1); c.restore(); } c.restore();
}
export const PILE = { bottle: [-112, -34], tin: [-34, -34], sack: [52, -34] };
export function goodsScene(c, t, S) {
  mound(c, 190, '#a9653f'); r(c, '#e3d2b0', -180, -30, 360, 32, 2); r(c, '#c9b58e', -180, -30, 360, 6);
  for (const x of [-164, -4, 156]) { r(c, '#0e5c52', x, -196, 8, 168); } f(c, '#c65a36', 'M-186-190L-160-232H160L186-190Z'); for (let i = 0; i < 17; i++) r(c, i % 2 ? '#a8462f' : '#d97048', -176 + i * 21, -192, 15, 8, 3); r(c, BOARD, -58, -226, 116, 26, 3); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-55, -223, 110, 20); text(c, 'माल गोदाम', 0, -212, 15, INK);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4 - j; i++) at(c, -148 + i * 25 + j * 12, -30 - j * 42, 1, () => bottle(c)); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) at(c, -34 + i * 36, -30 - j * 43, 1, () => tin(c)); for (const [x, y] of [[52, 0], [92, 0], [72, -40]]) at(c, x, -30 + y, .96, () => sack(c));
  at(c, 142, -30, 1.36, () => person(c, { top: '#d4143c', leg: '#fff8e6', dhoti: 1, turban: '#d4143c', tache: 1, arms: S.toss > 0 ? [-24, -96, 12, -98] : [-19, -46, 19, -46] }, S.still ? 0 : t));
}
export function askScene(c, t, S) {
  mound(c, 186, '#3a3340'); r(c, '#8d8375', -176, -10, 352, 12, 2);
  r(c, '#0e5c52', -150, -196, 190, 188, 3); r(c, '#fff1dc', -158, -206, 206, 12, 2); r(c, BOARD, -140, -188, 170, 40, 3); c.strokeStyle = INK; c.lineWidth = 2.4; c.strokeRect(-136, -184, 162, 32); text(c, 'पूछताछ', -96, -167, 21, INK); text(c, 'ENQUIRY', -12, -167, 17, INK);
  r(c, '#fff1dc', -132, -140, 154, 82, 3); r(c, '#ffd77a', -126, -134, 142, 70); r(c, '#f3b54a', -126, -88, 142, 24);
  c.save(); c.beginPath(); c.rect(-126, -134, 142, 70); c.clip(); r(c, '#a8462f', -120, -126, 30, 24); ln(c, '#fff1dc', 1.6, -114, -120, -96, -120); ln(c, '#fff1dc', 1.6, -114, -114, -96, -114); ln(c, '#fff1dc', 1.6, -114, -108, -100, -108); at(c, -44, -16, 1.12, () => person(c, { top: '#2d5f9a', leg: INK, vest: '#1c3f6b', arms: [-20, -52, 22 + (S.still ? 0 : Math.sin(t * 2) * 3), -56] }, S.still ? 0 : t)); c.restore(); for (let i = 0; i < 6; i++) r(c, 'rgba(23,18,12,.55)', -108 + i * 23, -134, 2, 30);
  r(c, '#c4502f', -140, -62, 170, 9, 2); r(c, '#0a463f', -140, -53, 170, 43);
  const who = S.who, k = S.whoK; c.save(); c.translate(92, -8); c.globalAlpha = k; c.translate((1 - k) * 26, 0); c.scale(-1.45, 1.45);
  if (who === 'sell') { person(c, { top: '#fff8e6', dhoti: 1, turban: '#e8562a', tache: 1, vest: '#7a2ea0', arms: [-17, -50, 22, -58] }, S.still ? 0 : t); at(c, -34, 0, .9, () => sack(c)); }
  if (who === 'stock') { person(c, { top: '#f07a4a', leg: '#3a4a6a', arms: [-15, -52, 15, -52] }, S.still ? 0 : t); r(c, '#b98a48', -22, -62, 44, 20, 2); for (let i = 0; i < 3; i++) at(c, -13 + i * 13, -58, .5, () => bottle(c)); r(c, '#a07234', -22, -58, 44, 16, 2); }
  if (who === 'visit') { person(c, { top: '#d4143c', leg: '#7e0d22', skirt: 1, scarf: '#f5b700', arms: [-19, -46, 20, -44] }, S.still ? 0 : t); at(c, 30, 0, .66, () => person(c, { top: '#ffe75a', leg: '#2d5f9a', arms: [-14, -66, 19, -84] }, S.still ? 0 : t + 1)); }
  c.restore(); o(c, '#fff3a0', 58, -190, 7); c.globalAlpha = .16; f(c, '#fff3a0', 'M58-190L150 0H20Z'); c.globalAlpha = 1; ln(c, '#8d8375', 3, 48, -200, 58, -200, 58, -196);
}
