// Drawing kit: flat 2D canvas, y goes down, scenes stand on y = 0. Glass, oil, bottles and the pour.
export const DARK = '#3a1238', OIL = '#ffb70a', DEEP = '#ee9200', PALE = '#ffd95c', MILK = '#fff6df', RED = '#e23a24', TAU = Math.PI * 2;
const cache = new Map(), P2 = d => { let p = cache.get(d); if (!p) cache.set(d, p = new Path2D(d)); return p; };
export const f = (c, col, d) => { c.fillStyle = col; c.fill(P2(d)); };
export const s = (c, col, w, d) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(P2(d)); };
export const r = (c, col, x, y, w, h, q = 0) => { c.fillStyle = col; c.beginPath(); q ? c.roundRect(x, y, w, h, q) : c.rect(x, y, w, h); c.fill(); };
export const o = (c, col, x, y, a, b = a, t = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), t, 0, TAU); c.fill(); };
export const ln = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
export const at = (c, x, y, k, fn, a = 0) => { c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(k, Math.abs(k)); fn(); c.restore(); };
export const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => { const h = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)), A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
export const text = (c, t, x, y, size, col, w = 800, max) => { c.fillStyle = col; c.font = `${w} ${size}px "Baloo 2",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };

// a thread of oil from a to b: thin where it is fast, wide where it lands
export function pour(c, x0, y0, x1, y1, w, t, still) {
  if (w < .3) return; const n = 14, L = [], R = [];
  for (let i = 0; i <= n; i++) { const q = i / n, wob = still ? 0 : Math.sin(q * 9 - t * 9) * w * .07 * q, x = lerp(x0, x1, q * q * (3 - 2 * q)) + wob, y = lerp(y0, y1, q), k = w * (1 - .42 * Math.sin(Math.min(1, q * 1.25) * Math.PI / 2) + (q > .9 ? (q - .9) * 5 : 0)) / 2; L.push([x - k, y]); R.unshift([x + k, y]); }
  c.fillStyle = OIL; c.beginPath(); [...L, ...R].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = Math.max(1, w * .16); c.lineCap = 'round'; c.beginPath(); L.slice(1, -2).forEach(([x, y], i) => i ? c.lineTo(x + w * .2, y) : c.moveTo(x + w * .2, y)); c.stroke();
}
export function nozzle(c, x, y) { r(c, 'rgba(255,255,255,.5)', x - 11, y - 30, 22, 24, 5); f(c, '#c9d3d6', `M${x - 14} ${y - 10}H${x + 14}L${x + 8} ${y + 4}H${x - 8}Z`); r(c, '#eef3f3', x - 16, y - 16, 32, 7, 3); }

// ---------- packs ----------
export const PACKS = {                                           // half width, height, half neck, neck height, shoulder
  p200: { w: 27, h: 128, nw: 9, nh: 18, sh: 26, vol: '200 ml' }, p500: { w: 35, h: 172, nw: 11, nh: 22, sh: 34, vol: '500 ml' }, p1: { w: 44, h: 224, nw: 13, nh: 26, sh: 46, vol: '1 L' },
  p5: { w: 74, h: 232, nw: 18, nh: 20, sh: 44, vol: '5 L', jar: 1 }, p15: { w: 78, h: 214, tin: 1, vol: '15 kg' }
};
export const outline = p => { const b = p.h - p.nh - p.sh, { w, h, nw, nh, sh } = p; return `M${-w + 9} 0Q${-w} 0 ${-w} -9V${-b}C${-w} ${-b - sh * .62} ${-nw} ${-b - sh * .5} ${-nw} ${-h + nh}V${-h}H${nw}V${-h + nh}C${nw} ${-b - sh * .5} ${w} ${-b - sh * .62} ${w} ${-b}V-9Q${w} 0 ${w - 9} 0Z`; };
function label(c, p, tin) {
  const w = p.w * (tin ? 1 : 1), h = p.h * (tin ? .56 : .36), y = tin ? -h - p.h * .2 : -h - p.h * .11;
  r(c, DARK, -w, y, w * 2, h); r(c, RED, -w, y + h - h * .17, w * 2, h * .17); r(c, OIL, -w, y + h * .02, w * 2, h * .03); const z = Math.min(w * .46, h * .3);
  text(c, 'पीलाबाद', tin ? 9 : 0, y + h * .3, z * (tin ? .92 : 1.06), PALE, 800, w * 1.8); text(c, 'PEELABAD', tin ? 9 : 0, y + h * .56, z * .62, MILK, 800, w * 1.75); text(c, p.vol, 0, y + h * .925, h * .14, '#fff', 700);
}
/* level is 0 to 1 when upright; when tilted give the oil's surface height in unrotated units */
export function bottle(c, p, level, { a = 0, surf = null, wave = 0, t = 0, cap = 1, plain = 0 } = {}) {
  c.save(); c.rotate(a);
  if (p.tin) {
    r(c, '#dfe5e6', -p.w, -p.h, p.w * 2, p.h, 5); r(c, '#b9c3c6', p.w - 16, -p.h, 16, p.h, 4); r(c, '#aab5b8', -p.w, -p.h, p.w * 2, 7, 3); r(c, '#aab5b8', -p.w, -7, p.w * 2, 7, 3); label(c, p, 1);
    r(c, '#8f9b9f', -p.w + 8, -p.h * .93, 9, p.h * .86, 4); r(c, OIL, -p.w + 9.5, -p.h * .08 - p.h * .84 * level, 6, p.h * .84 * level, 3);
    s(c, '#7d898d', 5, `M-26 ${-p.h}Q0 ${-p.h - 26} 26 ${-p.h}`); r(c, '#8f9b9f', 30, -p.h - 9, 26, 10, 3); if (cap > .01) r(c, RED, 28, -p.h - 14 - (1 - cap) * 60, 30, 10, 3); c.restore(); return;
  }
  const d = outline(p), g = P2(d); if (p.jar) s(c, 'rgba(255,255,255,.75)', 9, `M${p.nw + 6} ${-p.h + 12}Q${p.w + 22} ${-p.h + 8} ${p.w - 4} ${-p.h + p.nh + p.sh + 18}`);
  c.fillStyle = 'rgba(226,246,248,.42)'; c.fill(g); c.save(); c.clip(g); c.rotate(-a);
  const top = surf ?? -p.h * .93 * level; if (level > .004 || surf !== null) { c.fillStyle = OIL; c.beginPath(); c.moveTo(-400, 500); for (let x = -400; x <= 400; x += 14) c.lineTo(x, top + x * wave + Math.sin(x * .06 + t * 5) * Math.min(3, Math.abs(wave) * 26)); c.lineTo(400, 500); c.fill(); c.fillStyle = PALE; c.beginPath(); c.moveTo(-400, top - 400 * wave); c.lineTo(400, top + 400 * wave); c.lineTo(400, top + 400 * wave + 4); c.lineTo(-400, top - 400 * wave + 4); c.fill(); }
  c.rotate(a); r(c, 'rgba(226,120,0,.28)', p.w * .52, -p.h, p.w, p.h); c.restore(); if (!plain) { c.save(); c.clip(g); label(c, p); c.restore(); }
  c.save(); c.clip(g); for (const [y, h] of [[-.7, .21], [-.09, .05]]) r(c, 'rgba(255,255,255,.62)', -p.w * .82, p.h * y, p.w * .13, p.h * h, p.w * .07); c.restore(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4; c.stroke(g);
  r(c, '#eef6f6', -p.nw - 3, -p.h - 1, p.nw * 2 + 6, 6, 2); if (cap > .01) { r(c, RED, -p.nw - 4, -p.h - 15 - (1 - cap) * 70, p.nw * 2 + 8, 19, 4); r(c, '#ff7a5e', -p.nw - 1, -p.h - 13 - (1 - cap) * 70, 3, 14, 1.5); } c.restore();
}
export const smoke = (c, x, y, t, n, col, k = 1) => { for (let i = 0; i < n; i++) { const q = (t * .28 + i / n) % 1; c.globalAlpha = Math.sin(q * Math.PI) * .6; o(c, col, x + (rnd(i) - .5) * 130 * k + Math.sin(q * 6 + i) * 12, y - q * 150 * k, 8 + q * 22, 7 + q * 18); } c.globalAlpha = 1; };
